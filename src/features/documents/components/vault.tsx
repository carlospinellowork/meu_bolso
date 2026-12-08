"use client"

import Link from "next/link"
import * as React from "react"
import { Camera, FileText, FileUp, FolderLock, Images, Search, ShieldCheck, X } from "lucide-react"
import { toast } from "sonner"
import { DOC_CATEGORY_LABEL } from "@/db/catalog"
import type { DocCategory, DocumentRecord } from "@/db/types"
import { EmptyState, PageHeader, Pill } from "@/components/common/page"
import { Sheet } from "@/components/common/sheet"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { diffDays, formatDateBR, todayISO } from "@/lib/dates"
import { cn, formatBytes } from "@/lib/utils"
import { useQueryFlag } from "@/features/shared/hooks"
import { useDocuments } from "../hooks"
import { processFile, isPdf, type ProcessedFile } from "../images"
import { categoryCounts, emptyForm, expiringCount, expiryState, filterDocuments, formToInput, type DocFormState } from "../logic"
import { createDocument } from "../repo"
import { DocumentFormFields } from "./document-form"
import { DocThumb } from "./thumb"

interface Pending {
  key: string
  file: ProcessedFile
}

export function ExpiryPill({ doc, today }: { doc: Pick<DocumentRecord, "expiryDate">; today: string }) {
  const s = expiryState(doc.expiryDate, today)
  if (s === "expired") return <Pill tone="expense">Vencido</Pill>
  if (s === "soon") return <Pill tone="warning">Vence em {diffDays(today, doc.expiryDate as string)} d</Pill>
  return null
}

function DocCard({ doc, today }: { doc: DocumentRecord; today: string }) {
  return (
    <Link
      href={`/cofre/ver/?id=${doc.id}`}
      className="group flex min-h-[4.5rem] items-center gap-3 rounded-2xl border bg-card p-2.5 transition-colors hover:bg-muted/50 md:flex-col md:items-stretch md:gap-2.5 md:p-3"
    >
      <DocThumb coverFileId={doc.coverFileId} className="size-14 md:aspect-[4/3] md:size-auto md:w-full" />
      <div className="min-w-0 flex-1 space-y-1">
        <p className="truncate text-sm font-medium">{doc.title}</p>
        <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
          <span>{DOC_CATEGORY_LABEL[doc.category]}</span>
          <span aria-hidden>·</span>
          <span>
            {doc.fileCount} {doc.fileCount === 1 ? "arquivo" : "arquivos"}
          </span>
          <ExpiryPill doc={doc} today={today} />
        </div>
        {doc.expiryDate && <p className="text-xs text-muted-foreground">Validade {formatDateBR(doc.expiryDate)}</p>}
      </div>
    </Link>
  )
}

export function Vault() {
  const docs = useDocuments()
  const today = todayISO()
  const [query, setQuery] = React.useState("")
  const [category, setCategory] = React.useState<DocCategory | "todos">("todos")
  const [expiring, setExpiring] = React.useState(false)

  const cameraRef = React.useRef<HTMLInputElement>(null)
  const importRef = React.useRef<HTMLInputElement>(null)
  const [chooser, setChooser] = React.useState<"1" | "camera" | null>(null)
  const [pending, setPending] = React.useState<Pending[]>([])
  const [progress, setProgress] = React.useState<{ done: number; total: number } | null>(null)
  const [metaOpen, setMetaOpen] = React.useState(false)
  const [form, setForm] = React.useState<DocFormState>(() => emptyForm())
  const [saving, setSaving] = React.useState(false)

  const [flag, clearFlag] = useQueryFlag("novo")
  React.useEffect(() => {
    if (flag) {
      // Navegadores exigem um toque para abrir câmera/arquivos: mostramos a escolha.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setChooser(flag === "camera" ? "camera" : "1")
      clearFlag()
    }
  }, [flag, clearFlag])

  const all = React.useMemo(() => docs ?? [], [docs])
  const counts = React.useMemo(() => categoryCounts(all), [all])
  const expiringTotal = React.useMemo(() => expiringCount(all, today), [all, today])
  const visible = React.useMemo(() => filterDocuments(all, { query, category, expiring }, today), [all, query, category, expiring, today])
  const usedBytes = all.reduce((s, d) => s + d.totalSize, 0)

  const handleFiles = async (list: FileList | null, resetInput: HTMLInputElement | null) => {
    const files = list ? Array.from(list) : []
    if (resetInput) resetInput.value = ""
    if (files.length === 0) return
    setChooser(null)
    setMetaOpen(true)
    setProgress({ done: 0, total: files.length })
    const added: Pending[] = []
    for (const f of files) {
      try {
        const p = await processFile(f)
        added.push({ key: crypto.randomUUID(), file: p })
      } catch {
        toast.error("Não foi possível ler um dos arquivos.")
      }
      setProgress((s) => (s ? { ...s, done: s.done + 1 } : s))
    }
    setProgress(null)
    setPending((cur) => [...cur, ...added])
    setForm((cur) => {
      if (cur.titleTouched || cur.title) return cur
      const first = added[0]?.file.name.replace(/\.[^.]+$/, "") ?? ""
      return { ...cur, title: first }
    })
  }

  const resetMeta = () => {
    setMetaOpen(false)
    setPending([])
    setForm(emptyForm())
  }

  const save = async () => {
    if (pending.length === 0 || saving) return
    setSaving(true)
    try {
      const { document, duplicates } = await createDocument(
        formToInput(form),
        pending.map((p) => p.file),
      )
      toast.success(`Documento guardado (${document.fileCount} ${document.fileCount === 1 ? "arquivo" : "arquivos"}).`)
      if (duplicates.length > 0) {
        toast.warning(
          duplicates.length === 1
            ? "Um arquivo idêntico já existia no cofre."
            : `${duplicates.length} arquivos idênticos já existiam no cofre.`,
        )
      }
      resetMeta()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Não foi possível guardar o documento.")
    } finally {
      setSaving(false)
    }
  }

  const empty = docs && all.length === 0
  const picker = (
    <>
      <Button size="lg" onClick={() => cameraRef.current?.click()}>
        <Camera /> Fotografar
      </Button>
      <Button size="lg" variant="outline" onClick={() => importRef.current?.click()}>
        <FileUp /> Importar arquivo
      </Button>
    </>
  )

  return (
    <div className="space-y-5">
      <PageHeader
        title="Cofre de documentos"
        description="Guardados só neste aparelho. Nada é enviado para a internet."
        actions={<div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto">{picker}</div>}
      />

      <input
        ref={cameraRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(e) => handleFiles(e.target.files, e.target)}
      />
      <input
        ref={importRef}
        type="file"
        accept="image/*,application/pdf"
        multiple
        className="hidden"
        onChange={(e) => handleFiles(e.target.files, e.target)}
      />

      {empty ? (
        <EmptyState
          icon={FolderLock}
          title="Seu cofre está vazio"
          description="Fotografe ou importe RG, CNH, extratos, notas fiscais, contratos e comprovantes. Ficam organizados, pesquisáveis e prontos para a comprovação de renda."
          action={<div className="flex flex-wrap justify-center gap-2">{picker}</div>}
        />
      ) : (
        <>
          <div className="space-y-3">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                type="search"
                placeholder="Buscar por título, tag, nota ou arquivo"
                className="pl-9"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>
            <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] md:mx-0 md:flex-wrap md:px-0 [&::-webkit-scrollbar]:hidden">
              <Chip active={category === "todos" && !expiring} onClick={() => { setCategory("todos"); setExpiring(false) }}>
                Todos <span className="tabular opacity-70">{all.length}</span>
              </Chip>
              {expiringTotal > 0 && (
                <Chip active={expiring} onClick={() => setExpiring((v) => !v)} tone="warning">
                  Vencendo / vencidos <span className="tabular opacity-70">{expiringTotal}</span>
                </Chip>
              )}
              {(Object.keys(DOC_CATEGORY_LABEL) as DocCategory[])
                .filter((c) => counts.has(c))
                .map((c) => (
                  <Chip key={c} active={category === c} onClick={() => setCategory(category === c ? "todos" : c)}>
                    {DOC_CATEGORY_LABEL[c]} <span className="tabular opacity-70">{counts.get(c)}</span>
                  </Chip>
                ))}
            </div>
          </div>

          {docs && visible.length === 0 ? (
            <EmptyState icon={Search} title="Nada encontrado" description="Tente outro termo ou limpe os filtros." />
          ) : (
            <div className="grid grid-cols-1 gap-2.5 md:grid-cols-3 md:gap-3 lg:grid-cols-4">
              {visible.map((d) => (
                <DocCard key={d.id} doc={d} today={today} />
              ))}
            </div>
          )}

          <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <ShieldCheck className="size-3.5" strokeWidth={1.75} />
            {all.length} {all.length === 1 ? "documento" : "documentos"} · {formatBytes(usedBytes)} ocupados no aparelho
          </p>
        </>
      )}

      <Sheet
        open={chooser !== null}
        onOpenChange={(o) => !o && setChooser(null)}
        title="Guardar documento"
        description="Escolha como adicionar. Para frente e verso, tire uma foto de cada lado."
      >
        <div className="grid gap-2 pt-2">
          <Button size="lg" variant={chooser === "camera" ? "default" : "outline"} onClick={() => cameraRef.current?.click()}>
            <Camera /> Fotografar com a câmera
          </Button>
          <Button size="lg" variant={chooser === "camera" ? "outline" : "default"} onClick={() => importRef.current?.click()}>
            <FileUp /> Importar imagem ou PDF
          </Button>
        </div>
      </Sheet>

      <Sheet
        open={metaOpen}
        onOpenChange={(o) => !o && !saving && resetMeta()}
        title="Novo documento"
        description="Confira os dados antes de guardar."
        size="lg"
        footer={
          <>
            <Button variant="outline" size="lg" onClick={resetMeta} disabled={saving}>
              Cancelar
            </Button>
            <Button size="lg" onClick={save} disabled={saving || progress !== null || pending.length === 0}>
              {saving ? "Guardando..." : "Guardar no cofre"}
            </Button>
          </>
        }
      >
        <div className="space-y-4 pt-1">
          <div className="space-y-2">
            {progress && (
              <p className="text-sm text-muted-foreground" role="status">
                Processando {Math.min(progress.done + 1, progress.total)} de {progress.total}...
              </p>
            )}
            <ul className="space-y-1.5">
              {pending.map((p) => (
                <li key={p.key} className="flex items-center gap-2.5 rounded-xl border bg-card p-2 text-sm">
                  {isPdf(p.file.mime) ? <FileText className="size-5 shrink-0 text-muted-foreground" strokeWidth={1.75} /> : <Images className="size-5 shrink-0 text-muted-foreground" strokeWidth={1.75} />}
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{p.file.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {p.file.compressed
                        ? `${formatBytes(p.file.originalSize)} → ${formatBytes(p.file.size)} (otimizado)`
                        : formatBytes(p.file.size)}
                    </p>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label="Remover arquivo"
                    onClick={() => setPending((cur) => cur.filter((x) => x.key !== p.key))}
                  >
                    <X />
                  </Button>
                </li>
              ))}
            </ul>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" size="sm" onClick={() => cameraRef.current?.click()}>
                <Camera /> Outra foto
              </Button>
              <Button variant="outline" size="sm" onClick={() => importRef.current?.click()}>
                <FileUp /> Adicionar arquivo
              </Button>
            </div>
          </div>
          <DocumentFormFields value={form} onChange={setForm} />
        </div>
      </Sheet>
    </div>
  )
}

function Chip({
  active,
  onClick,
  children,
  tone,
}: {
  active: boolean
  onClick: () => void
  children: React.ReactNode
  tone?: "warning"
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-sm whitespace-nowrap transition-colors",
        active
          ? "border-transparent bg-primary text-primary-foreground"
          : cn("bg-card hover:bg-muted", tone === "warning" && "text-warning"),
      )}
    >
      {children}
    </button>
  )
}
