"use client"

import { useLiveQuery } from "dexie-react-hooks"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import * as React from "react"
import { ArrowLeft, ChevronLeft, ChevronRight, Download, FilePlus2, FileQuestion, Pencil, Share2, Trash2, Unlink } from "lucide-react"
import { toast } from "sonner"
import { DOC_CATEGORY_LABEL, DOC_TYPE_BY_ID } from "@/db/catalog"
import { db } from "@/db/database"
import type { FileRecord, Link as DocLink } from "@/db/types"
import { useConfirm } from "@/components/common/confirm"
import { EmptyState, Panel, Pill } from "@/components/common/page"
import { Sheet } from "@/components/common/sheet"
import { Button, buttonVariants } from "@/components/ui/button"
import { formatDateBR, formatMonthLong, todayISO } from "@/lib/dates"
import { cn, downloadBlob, formatBytes } from "@/lib/utils"
import { useEntityName } from "@/features/shared/hooks"
import { useObjectUrl } from "../hooks"
import { isImage, isPdf, processFile } from "../images"
import { docToForm, formToInput, type DocFormState } from "../logic"
import { LINK_TARGET_LABEL, addFiles, deleteDocument, removeFile, resolveTargetLabel, unlinkDocument, updateDocument } from "../repo"
import { DocumentFormFields } from "./document-form"
import { ExpiryPill } from "./vault"

function NotFound() {
  return (
    <EmptyState
      icon={FileQuestion}
      title="Documento não encontrado"
      description="Ele pode ter sido excluído ou o link está incompleto."
      action={
        <Link href="/cofre/" className={buttonVariants({ variant: "default", size: "lg" })}>
          Voltar ao cofre
        </Link>
      }
    />
  )
}

export function DocumentViewer() {
  const id = useSearchParams().get("id")
  if (!id) return <NotFound />
  return <ViewerInner id={id} />
}

function LinkRow({ link, onUnlink }: { link: DocLink; onUnlink: (id: string) => void }) {
  const label = useLiveQuery(() => resolveTargetLabel(link.targetType, link.targetId), [link.targetType, link.targetId])
  return (
    <li className="flex items-center gap-2 rounded-xl border bg-card px-3 py-2 text-sm">
      <Pill tone="neutral">{LINK_TARGET_LABEL[link.targetType]}</Pill>
      <span className="min-w-0 flex-1 truncate">{label ?? "..."}</span>
      <Button variant="ghost" size="icon-sm" aria-label="Desvincular" onClick={() => onUnlink(link.id)}>
        <Unlink />
      </Button>
    </li>
  )
}

function ViewerInner({ id }: { id: string }) {
  const router = useRouter()
  const confirm = useConfirm()
  const entityName = useEntityName()
  const doc = useLiveQuery(async () => ({ value: await db.documents.get(id) }), [id])
  const files = useLiveQuery(
    async () => (await db.files.where("documentId").equals(id).toArray()).sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
    [id],
  )
  const links = useLiveQuery(() => db.links.where("documentId").equals(id).toArray(), [id])

  const [index, setIndex] = React.useState(0)
  const [editing, setEditing] = React.useState(false)
  const [form, setForm] = React.useState<DocFormState | null>(null)
  const [busy, setBusy] = React.useState(false)
  const addRef = React.useRef<HTMLInputElement>(null)

  const list: FileRecord[] = files ?? []
  const safeIndex = Math.min(index, Math.max(0, list.length - 1))
  const current = list[safeIndex]
  const url = useObjectUrl(current?.blob)

  if (!doc || !files) return null
  const d = doc.value
  if (!d) return <NotFound />

  const today = todayISO()
  const info = d.docType ? DOC_TYPE_BY_ID[d.docType] : undefined

  const share = async () => {
    if (!current) return
    const file = new File([current.blob], current.name, { type: current.mime })
    try {
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: d.title })
        return
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return
    }
    downloadBlob(current.blob, current.name)
  }

  const saveMeta = async () => {
    if (!form) return
    setBusy(true)
    try {
      await updateDocument(id, formToInput(form))
      toast.success("Dados atualizados.")
      setEditing(false)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Não foi possível salvar.")
    } finally {
      setBusy(false)
    }
  }

  const onAdd = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = Array.from(e.target.files ?? [])
    e.target.value = ""
    if (picked.length === 0) return
    setBusy(true)
    try {
      const processed = []
      for (const f of picked) processed.push(await processFile(f))
      const dups = await addFiles(id, processed)
      toast.success("Arquivos adicionados.")
      if (dups.length > 0) toast.warning("Algum arquivo idêntico já existia em outro documento.")
      setIndex(list.length)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Não foi possível adicionar.")
    } finally {
      setBusy(false)
    }
  }

  const onRemoveFile = async () => {
    if (!current) return
    if (list.length <= 1) {
      toast.info("Este é o único arquivo. Para apagá-lo, exclua o documento.")
      return
    }
    if (!(await confirm({ title: "Remover este arquivo?", description: "Ele será apagado do aparelho.", confirmLabel: "Remover", destructive: true }))) return
    await removeFile(id, current.id)
    toast.success("Arquivo removido.")
  }

  const onDelete = async () => {
    if (!(await confirm({ title: "Excluir documento?", description: "O documento, seus arquivos e vínculos serão apagados do aparelho. Não dá para desfazer.", confirmLabel: "Excluir", destructive: true }))) return
    await deleteDocument(id)
    toast.success("Documento excluído.")
    router.replace("/cofre/")
  }

  const onUnlink = async (linkId: string) => {
    if (!(await confirm({ title: "Desvincular?", confirmLabel: "Desvincular" }))) return
    await unlinkDocument(linkId)
  }

  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <Link href="/cofre/" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-4" /> Cofre
        </Link>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0 space-y-1.5">
            <h1 className="text-2xl font-semibold tracking-tight break-words">{d.title}</h1>
            <div className="flex flex-wrap items-center gap-1.5">
              <Pill tone="primary">{info?.label ?? DOC_CATEGORY_LABEL[d.category]}</Pill>
              {d.entityId && entityName(d.entityId) && <Pill>{entityName(d.entityId)}</Pill>}
              <ExpiryPill doc={d} today={today} />
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => { setForm(docToForm(d)); setEditing(true) }}>
              <Pencil /> Editar
            </Button>
            <Button variant="destructive" onClick={onDelete}>
              <Trash2 /> Excluir
            </Button>
          </div>
        </div>
      </div>

      <Panel bodyClassName="p-2 md:p-3">
        {current ? (
          <div className="space-y-3">
            <div className="relative flex min-h-[50dvh] items-center justify-center overflow-hidden rounded-xl bg-muted">
              {url && isImage(current.mime) && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={url} alt={d.title} className="max-h-[75dvh] w-full object-contain" />
              )}
              {url && isPdf(current.mime) && (
                <iframe src={url} title={d.title} className="h-[75dvh] w-full border-0" />
              )}
              {!isImage(current.mime) && !isPdf(current.mime) && (
                <p className="p-6 text-sm text-muted-foreground">Sem pré-visualização para este tipo de arquivo.</p>
              )}
              {list.length > 1 && (
                <>
                  <Button variant="secondary" size="icon-lg" aria-label="Arquivo anterior" className="absolute top-1/2 left-2 -translate-y-1/2 shadow" disabled={safeIndex === 0} onClick={() => setIndex(safeIndex - 1)}>
                    <ChevronLeft />
                  </Button>
                  <Button variant="secondary" size="icon-lg" aria-label="Próximo arquivo" className="absolute top-1/2 right-2 -translate-y-1/2 shadow" disabled={safeIndex === list.length - 1} onClick={() => setIndex(safeIndex + 1)}>
                    <ChevronRight />
                  </Button>
                </>
              )}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 px-1">
              <p className="min-w-0 truncate text-xs text-muted-foreground">
                {list.length > 1 ? `${safeIndex + 1} de ${list.length} · ` : ""}
                {current.name} · {formatBytes(current.size)}
              </p>
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" size="sm" onClick={share}>
                  {typeof navigator !== "undefined" && "share" in navigator ? <Share2 /> : <Download />}
                  {isPdf(current.mime) ? "Abrir / compartilhar" : "Compartilhar"}
                </Button>
                <Button variant="outline" size="sm" onClick={() => downloadBlob(current.blob, current.name)}>
                  <Download /> Baixar
                </Button>
                <Button variant="ghost" size="sm" onClick={onRemoveFile}>
                  <Trash2 /> Remover arquivo
                </Button>
              </div>
            </div>
          </div>
        ) : (
          <p className="p-6 text-center text-sm text-muted-foreground">Sem arquivos.</p>
        )}
      </Panel>

      <div className="flex flex-wrap gap-2">
        <input ref={addRef} type="file" accept="image/*,application/pdf" multiple className="hidden" onChange={onAdd} />
        <Button variant="outline" disabled={busy} onClick={() => addRef.current?.click()}>
          <FilePlus2 /> {busy ? "Processando..." : "Adicionar arquivos"}
        </Button>
      </div>

      <Panel title="Detalhes">
        <dl className="grid grid-cols-1 gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
          <Detail label="Categoria" value={DOC_CATEGORY_LABEL[d.category]} />
          <Detail label="Emissão" value={formatDateBR(d.issueDate)} />
          <Detail label="Validade" value={formatDateBR(d.expiryDate)} />
          <Detail label="Mês de referência" value={d.periodRef ? formatMonthLong(d.periodRef) : ""} />
          <Detail label="Ano de referência" value={d.yearRef ? String(d.yearRef) : ""} />
          <Detail label="Tamanho" value={`${formatBytes(d.totalSize)} em ${d.fileCount} ${d.fileCount === 1 ? "arquivo" : "arquivos"}`} />
          <Detail label="Tags" value={d.tags.join(", ")} />
          <Detail label="Notas" value={d.notes ?? ""} className="sm:col-span-2" />
        </dl>
      </Panel>

      <Panel title="Vínculos" description="Registros do app aos quais este documento está ligado.">
        {links && links.length > 0 ? (
          <ul className="space-y-1.5">
            {links.map((l) => (
              <LinkRow key={l.id} link={l} onUnlink={onUnlink} />
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">Nenhum vínculo. Você pode vincular a partir de contratos, movimentações e outros registros.</p>
        )}
      </Panel>

      <Sheet
        open={editing}
        onOpenChange={setEditing}
        title="Editar documento"
        size="lg"
        footer={
          <>
            <Button variant="outline" size="lg" onClick={() => setEditing(false)}>
              Cancelar
            </Button>
            <Button size="lg" onClick={saveMeta} disabled={busy}>
              Salvar
            </Button>
          </>
        }
      >
        <div className="pt-1">{form && <DocumentFormFields value={form} onChange={setForm} />}</div>
      </Sheet>
    </div>
  )
}

function Detail({ label, value, className }: { label: string; value: string; className?: string }) {
  if (!value) return null
  return (
    <div className={cn("space-y-0.5", className)}>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="break-words whitespace-pre-wrap">{value}</dd>
    </div>
  )
}
