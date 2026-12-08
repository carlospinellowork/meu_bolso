// Montagem e leitura do conteúdo do backup (ZIP com JSON + arquivos binários).
import { strFromU8, strToU8, unzipSync, zipSync, type Zippable } from "fflate"
import { DATA_TABLES, type DataTableName, type MeuBolsoDB } from "@/db/database"
import type { FileRecord } from "@/db/types"
import { sha256Hex } from "@/lib/ids"

export const BACKUP_FORMAT = "meubolso-backup"
export const BACKUP_FORMAT_VERSION = 1

export type BackupKind = "completo" | "dados"

export interface FileEntry {
  id: string
  path: string
  thumbPath?: string | null
  size: number
  sha256: string
  mime: string
}

export interface BackupManifest {
  format: typeof BACKUP_FORMAT
  formatVersion: number
  schemaVersion: number
  appVersion: string
  createdAt: string
  kind: BackupKind
  deviceLabel?: string
  dbInstanceId?: string
  counts: Record<string, number>
  files: FileEntry[]
}

export type FileMeta = Omit<FileRecord, "blob" | "thumb">

export interface BackupContents {
  manifest: BackupManifest
  tables: Record<DataTableName, Record<string, unknown>[]>
  fileMetas: FileMeta[]
  /** Bytes dos arquivos por id (vazio em backup só de dados). */
  fileBytes: Map<string, { blob: Uint8Array; thumb?: Uint8Array }>
}

export class BackupFormatError extends Error {
  constructor(message: string) {
    super(message)
    this.name = "BackupFormatError"
  }
}

async function blobBytes(b: Blob): Promise<Uint8Array> {
  return new Uint8Array(await b.arrayBuffer())
}

export async function buildArchive(
  db: MeuBolsoDB,
  opts: { kind: BackupKind; appVersion: string; deviceLabel?: string; onProgress?: (p: number) => void },
): Promise<Uint8Array> {
  const zip: Zippable = {}
  const counts: Record<string, number> = {}

  // Leitura consistente de todas as tabelas.
  const tables = await db.transaction("r", [...DATA_TABLES.map((t) => db.table(t)), db.files, db.settings], async () => {
    const out: Partial<Record<DataTableName, unknown[]>> = {}
    for (const t of DATA_TABLES) out[t] = await db.table(t).toArray()
    return out as Record<DataTableName, unknown[]>
  })
  for (const t of DATA_TABLES) {
    counts[t] = tables[t].length
    zip[`data/${t}.json`] = [strToU8(JSON.stringify(tables[t])), { level: 6 }]
  }

  const fileEntries: FileEntry[] = []
  const metas: FileMeta[] = []
  const fileIds = (await db.files.toCollection().primaryKeys()) as string[]
  let done = 0
  for (const id of fileIds) {
    const f = await db.files.get(id)
    if (!f) continue
    const { blob, thumb, ...meta } = f
    metas.push(meta)
    if (opts.kind === "completo") {
      const bytes = await blobBytes(blob)
      const entry: FileEntry = { id, path: `files/${id}`, size: bytes.length, sha256: f.sha256, mime: f.mime }
      // Arquivos (JPEG/PDF) já são comprimidos: guardar sem recompressão.
      zip[entry.path] = [bytes, { level: 0 }]
      if (thumb) {
        entry.thumbPath = `thumbs/${id}`
        zip[entry.thumbPath] = [await blobBytes(thumb), { level: 0 }]
      }
      fileEntries.push(entry)
    }
    done++
    opts.onProgress?.(done / Math.max(1, fileIds.length))
  }
  counts.files = metas.length
  zip["data/files.json"] = [strToU8(JSON.stringify(metas)), { level: 6 }]

  const settings = await db.settings.toArray()
  const manifest: BackupManifest = {
    format: BACKUP_FORMAT,
    formatVersion: BACKUP_FORMAT_VERSION,
    schemaVersion: db.verno,
    appVersion: opts.appVersion,
    createdAt: new Date().toISOString(),
    kind: opts.kind,
    deviceLabel: opts.deviceLabel,
    dbInstanceId: settings.find((s) => s.key === "dbInstanceId")?.value as string | undefined,
    counts,
    files: fileEntries,
  }
  zip["manifest.json"] = [strToU8(JSON.stringify(manifest, null, 2)), { level: 6 }]
  return zipSync(zip)
}

function isRecordArray(v: unknown): v is Record<string, unknown>[] {
  return Array.isArray(v) && v.every((r) => r && typeof r === "object" && typeof (r as { id?: unknown }).id === "string")
}

/** Lê e valida o ZIP: estrutura, versões e integridade (SHA-256) de cada arquivo. */
export async function readArchive(zipBytes: Uint8Array, currentSchemaVersion: number): Promise<BackupContents> {
  let entries: Record<string, Uint8Array>
  try {
    entries = unzipSync(zipBytes)
  } catch {
    throw new BackupFormatError("Conteúdo do backup corrompido.")
  }
  const manifestRaw = entries["manifest.json"]
  if (!manifestRaw) throw new BackupFormatError("Backup sem manifesto.")
  const manifest = JSON.parse(strFromU8(manifestRaw)) as BackupManifest
  if (manifest.format !== BACKUP_FORMAT) throw new BackupFormatError("Este arquivo não é um backup do Meu Bolso.")
  if (manifest.formatVersion > BACKUP_FORMAT_VERSION || manifest.schemaVersion > currentSchemaVersion) {
    throw new BackupFormatError("Este backup foi criado por uma versão mais nova do Meu Bolso. Atualize o app antes de restaurar.")
  }

  const tables = {} as Record<DataTableName, Record<string, unknown>[]>
  for (const t of DATA_TABLES) {
    const raw = entries[`data/${t}.json`]
    const parsed = raw ? JSON.parse(strFromU8(raw)) : []
    if (!isRecordArray(parsed)) throw new BackupFormatError(`Dados inválidos na tabela "${t}".`)
    if (manifest.counts[t] !== undefined && manifest.counts[t] !== parsed.length) {
      throw new BackupFormatError(`A tabela "${t}" está incompleta no backup.`)
    }
    tables[t] = parsed
  }
  const fileMetasRaw = entries["data/files.json"]
  const fileMetas = (fileMetasRaw ? JSON.parse(strFromU8(fileMetasRaw)) : []) as FileMeta[]
  if (!isRecordArray(fileMetas)) throw new BackupFormatError("Lista de arquivos inválida.")

  const fileBytes = new Map<string, { blob: Uint8Array; thumb?: Uint8Array }>()
  for (const entry of manifest.files) {
    const blob = entries[entry.path]
    if (!blob) throw new BackupFormatError("Um arquivo do cofre está faltando no backup.")
    const hash = await sha256Hex(blob)
    if (hash !== entry.sha256) throw new BackupFormatError("Falha de integridade: um arquivo do cofre foi alterado ou corrompido.")
    fileBytes.set(entry.id, { blob, thumb: entry.thumbPath ? entries[entry.thumbPath] : undefined })
  }
  return { manifest, tables, fileMetas, fileBytes }
}
