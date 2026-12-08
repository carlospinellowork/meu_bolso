"use client"

import { useLiveQuery } from "dexie-react-hooks"
import Link from "next/link"
import * as React from "react"
import { Paperclip, Plus, Unlink } from "lucide-react"
import { toast } from "sonner"
import { db } from "@/db/database"
import type { DocumentRecord, LinkTarget } from "@/db/types"
import { Sheet } from "@/components/common/sheet"
import { useConfirm } from "@/components/common/confirm"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { normalizeText } from "@/lib/utils"
import { linkDocument, unlinkDocument } from "../repo"
import { DocThumb } from "./thumb"

/** Lista os documentos do cofre vinculados a um registro e permite anexar/desvincular. */
export function LinkedDocuments({
  targetType,
  targetId,
  title = "Documentos",
}: {
  targetType: LinkTarget
  targetId: string
  title?: string
}) {
  const confirm = useConfirm()
  const [open, setOpen] = React.useState(false)
  const [query, setQuery] = React.useState("")

  const linked = useLiveQuery(
    async () => {
      const links = await db.links.where("[targetType+targetId]").equals([targetType, targetId]).toArray()
      const docs = await db.documents.bulkGet(links.map((l) => l.documentId))
      return links.flatMap((l, i) => (docs[i] ? [{ link: l, doc: docs[i] as DocumentRecord }] : []))
    },
    [targetType, targetId],
  )
  const all = useLiveQuery(() => db.documents.toArray(), [], [] as DocumentRecord[])

  const linkedIds = new Set((linked ?? []).map((x) => x.doc.id))
  const terms = normalizeText(query).split(/\s+/).filter(Boolean)
  const candidates = all
    .filter((d) => !d.archivedAt && !linkedIds.has(d.id) && terms.every((t) => d.searchText.includes(t)))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .slice(0, 30)

  const attach = async (d: DocumentRecord) => {
    try {
      await linkDocument(d.id, targetType, targetId)
      toast.success("Documento vinculado.")
      setOpen(false)
      setQuery("")
    } catch {
      toast.error("Não foi possível vincular o documento.")
    }
  }

  const detach = async (linkId: string) => {
    if (!(await confirm({ title: "Desvincular documento?", description: "O documento continua no cofre.", confirmLabel: "Desvincular" }))) return
    await unlinkDocument(linkId)
    toast.success("Vínculo removido.")
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-1.5 text-sm font-medium">
          <Paperclip className="size-4 text-muted-foreground" strokeWidth={1.75} />
          {title}
        </h3>
        <Button variant="outline" size="sm" onClick={() => setOpen(true)}>
          <Plus /> Vincular documento
        </Button>
      </div>

      {linked && linked.length === 0 && <p className="text-sm text-muted-foreground">Nenhum documento vinculado.</p>}
      <ul className="space-y-1.5">
        {(linked ?? []).map(({ link, doc }) => (
          <li key={link.id} className="flex items-center gap-3 rounded-xl border bg-card p-2">
            <DocThumb coverFileId={doc.coverFileId} className="size-11" />
            <Link href={`/cofre/ver/?id=${doc.id}`} className="min-w-0 flex-1 truncate text-sm font-medium hover:underline">
              {doc.title}
            </Link>
            <Button variant="ghost" size="icon-sm" aria-label="Desvincular" onClick={() => detach(link.id)}>
              <Unlink />
            </Button>
          </li>
        ))}
      </ul>

      <Sheet open={open} onOpenChange={setOpen} title="Vincular documento" description="Escolha um documento do cofre.">
        <div className="space-y-3 pt-1">
          <Input placeholder="Buscar no cofre" value={query} onChange={(e) => setQuery(e.target.value)} />
          {candidates.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              {all.length === 0 ? "O cofre ainda está vazio." : "Nenhum documento encontrado."}
            </p>
          ) : (
            <ul className="space-y-1.5">
              {candidates.map((d) => (
                <li key={d.id}>
                  <button
                    type="button"
                    onClick={() => attach(d)}
                    className="flex min-h-14 w-full items-center gap-3 rounded-xl border bg-card p-2 text-left hover:bg-muted"
                  >
                    <DocThumb coverFileId={d.coverFileId} className="size-11" />
                    <span className="min-w-0 flex-1 truncate text-sm font-medium">{d.title}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </Sheet>
    </div>
  )
}
