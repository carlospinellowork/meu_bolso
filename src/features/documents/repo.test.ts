import { beforeEach, describe, expect, it } from "vitest"
import { db } from "@/db/database"
import { createDocument, addFiles, removeFile, deleteDocument, linkDocument } from "./repo"
import type { DocumentInput } from "./logic"
import type { ProcessedFile } from "./images"

const input: DocumentInput = {
  title: "RG Carlos",
  category: "identidade",
  docType: "rg",
  entityId: "pf",
  issueDate: null,
  expiryDate: null,
  periodRef: null,
  yearRef: null,
  tags: ["pessoal"],
  notes: "",
}
const pf = (name: string, text: string): ProcessedFile => {
  const blob = new Blob([text], { type: "application/pdf" })
  return { name, mime: "application/pdf", size: blob.size, originalSize: blob.size, blob, thumb: null, width: null, height: null, compressed: false }
}

beforeEach(async () => {
  await db.documents.clear()
  await db.files.clear()
  await db.links.clear()
})

describe("repo do cofre", () => {
  it("cria com N arquivos, recalcula ao adicionar/remover e avisa duplicado", async () => {
    const { document } = await createDocument(input, [pf("frente.pdf", "aaa"), pf("verso.pdf", "bbbb")])
    expect(document.fileCount).toBe(2)
    expect(document.totalSize).toBe(7)

    const dups = await addFiles(document.id, [pf("outro.pdf", "aaa")])
    expect(dups).toHaveLength(0) // mesmo documento não conta como duplicado externo
    const second = await createDocument({ ...input, title: "Cópia" }, [pf("copia.pdf", "aaa")])
    expect(second.duplicates[0].existingDocumentId).toBe(document.id)

    const files = await db.files.where("documentId").equals(document.id).toArray()
    await removeFile(document.id, files.find((f) => f.name === "frente.pdf")!.id)
    const d = await db.documents.get(document.id)
    expect(d?.fileCount).toBe(2)
    expect(d?.searchText).toContain("outro.pdf")
    expect(d?.searchText).not.toContain("frente.pdf")
  })

  it("exclui documento com arquivos e vínculos", async () => {
    const { document } = await createDocument(input, [pf("a.pdf", "x")])
    await linkDocument(document.id, "contract", "c1")
    await linkDocument(document.id, "contract", "c1")
    expect(await db.links.count()).toBe(1)
    await deleteDocument(document.id)
    expect(await db.documents.count()).toBe(0)
    expect(await db.files.count()).toBe(0)
    expect(await db.links.count()).toBe(0)
  })
})
