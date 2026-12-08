// Gravação do cofre de documentos. Documento + arquivos entram numa única transação.
import { db } from "@/db/database"
import { buildRecord, createRecord } from "@/db/repo"
import { describeStorageError } from "@/db/storage"
import type { DocumentRecord, FileRecord, Link, LinkTarget } from "@/db/types"
import { newId, sha256Hex } from "@/lib/ids"
import { buildSearchText, type DocumentInput } from "./logic"
import type { ProcessedFile } from "./images"

export interface DuplicateWarning {
  fileName: string
  existingDocumentId: string
}

function searchTextFor(input: DocumentInput, fileNames: string[]): string {
  return buildSearchText({
    title: input.title,
    tags: input.tags,
    notes: input.notes,
    fileNames,
    docType: input.docType,
    category: input.category,
  })
}

function summarize(files: Pick<FileRecord, "id" | "size" | "name">[]) {
  return {
    fileCount: files.length,
    totalSize: files.reduce((s, f) => s + f.size, 0),
    coverFileId: files[0]?.id ?? null,
  }
}

async function toFileRecord(documentId: string, p: ProcessedFile): Promise<FileRecord> {
  const hash = await sha256Hex(await p.blob.arrayBuffer())
  return buildRecord<FileRecord>({
    documentId,
    name: p.name,
    mime: p.mime,
    size: p.size,
    sha256: hash,
    blob: p.blob,
    thumb: p.thumb,
    width: p.width,
    height: p.height,
  })
}

async function findDuplicates(records: FileRecord[]): Promise<DuplicateWarning[]> {
  if (records.length === 0) return []
  const existing = await db.files
    .where("sha256")
    .anyOf(records.map((r) => r.sha256))
    .toArray()
  const out: DuplicateWarning[] = []
  for (const r of records) {
    const hit = existing.find((e) => e.sha256 === r.sha256 && e.documentId !== r.documentId)
    if (hit) out.push({ fileName: r.name, existingDocumentId: hit.documentId })
  }
  return out
}

/** Cria o documento com todos os arquivos numa única transação. */
export async function createDocument(
  input: DocumentInput,
  files: ProcessedFile[],
): Promise<{ document: DocumentRecord; duplicates: DuplicateWarning[] }> {
  const id = newId()
  const records = await Promise.all(files.map((f) => toFileRecord(id, f)))
  const duplicates = await findDuplicates(records)
  const document = buildRecord<DocumentRecord>({
    id,
    ...input,
    ...summarize(records),
    searchText: searchTextFor(
      input,
      records.map((r) => r.name),
    ),
  })
  try {
    await db.transaction("rw", db.documents, db.files, async () => {
      await db.documents.add(document)
      await db.files.bulkAdd(records)
    })
  } catch (err) {
    throw describeStorageError(err)
  }
  return { document, duplicates }
}

async function recompute(id: string, input?: DocumentInput): Promise<void> {
  const doc = await db.documents.get(id)
  if (!doc) return
  const files = await db.files.where("documentId").equals(id).toArray()
  files.sort((a, b) => a.createdAt.localeCompare(b.createdAt))
  const meta = input ?? doc
  await db.documents.update(id, {
    ...(input ?? {}),
    ...summarize(files),
    searchText: searchTextFor(
      {
        title: meta.title,
        category: meta.category,
        docType: meta.docType ?? null,
        tags: meta.tags,
        notes: meta.notes ?? "",
      } as DocumentInput,
      files.map((f) => f.name),
    ),
    updatedAt: new Date().toISOString(),
  } as never)
}

export async function updateDocument(id: string, input: DocumentInput): Promise<void> {
  try {
    await db.transaction("rw", db.documents, db.files, () => recompute(id, input))
  } catch (err) {
    throw describeStorageError(err)
  }
}

export async function addFiles(documentId: string, files: ProcessedFile[]): Promise<DuplicateWarning[]> {
  const records = await Promise.all(files.map((f) => toFileRecord(documentId, f)))
  const duplicates = await findDuplicates(records)
  try {
    await db.transaction("rw", db.documents, db.files, async () => {
      await db.files.bulkAdd(records)
      await recompute(documentId)
    })
  } catch (err) {
    throw describeStorageError(err)
  }
  return duplicates
}

export async function removeFile(documentId: string, fileId: string): Promise<void> {
  await db.transaction("rw", db.documents, db.files, async () => {
    await db.files.delete(fileId)
    await recompute(documentId)
  })
}

export async function deleteDocument(id: string): Promise<void> {
  await db.transaction("rw", db.documents, db.files, db.links, async () => {
    await db.files.where("documentId").equals(id).delete()
    await db.links.where("documentId").equals(id).delete()
    await db.documents.delete(id)
  })
}

export async function linkDocument(documentId: string, targetType: LinkTarget, targetId: string): Promise<void> {
  const existing = await db.links.where("documentId").equals(documentId).toArray()
  if (existing.some((l) => l.targetType === targetType && l.targetId === targetId)) return
  await createRecord<Link>(db.links, { documentId, targetType, targetId })
}

export async function unlinkDocument(linkId: string): Promise<void> {
  await db.links.delete(linkId)
}

export const LINK_TARGET_LABEL: Record<LinkTarget, string> = {
  transaction: "Movimentação",
  contract: "Contrato",
  asset: "Patrimônio",
  debt: "Dívida",
  fiscalInvoice: "Nota fiscal",
  obligation: "Obrigação",
  company: "Empresa",
  account: "Conta",
  card: "Cartão",
}

/** Rótulo legível do registro vinculado (sem dados sensíveis em log). */
export async function resolveTargetLabel(type: LinkTarget, id: string): Promise<string> {
  switch (type) {
    case "transaction":
      return (await db.transactions.get(id))?.description ?? "Registro removido"
    case "contract":
      return (await db.contracts.get(id))?.title ?? "Registro removido"
    case "asset":
      return (await db.assets.get(id))?.name ?? "Registro removido"
    case "debt":
      return (await db.debts.get(id))?.name ?? "Registro removido"
    case "fiscalInvoice":
      return (await db.fiscalInvoices.get(id))?.number ?? "Registro removido"
    case "obligation":
      return (await db.obligations.get(id))?.title ?? "Registro removido"
    case "company":
      return (await db.companies.get(id))?.razaoSocial ?? "Registro removido"
    case "account":
      return (await db.accounts.get(id))?.name ?? "Registro removido"
    case "card":
      return (await db.cards.get(id))?.name ?? "Registro removido"
  }
}
