// Prévia e aplicação da restauração (atômica: tudo ou nada).
import { DATA_TABLES, type DataTableName, type MeuBolsoDB } from "@/db/database"
import type { FileRecord } from "@/db/types"
import type { BackupContents } from "./archive"

export type RestoreMode = "mesclar" | "substituir"

export interface TablePreview {
  table: DataTableName | "files"
  total: number
  /** Não existem neste aparelho. */
  novos: number
  /** Idênticos (mesmo id e mesma data de alteração). */
  iguais: number
  /** Existem aqui e a versão do backup é mais recente (será usada ao mesclar). */
  maisRecentesNoBackup: number
  /** Existem aqui e a versão deste aparelho é mais recente (mantida ao mesclar). */
  maisRecentesAqui: number
}

export interface RestorePreview {
  tables: TablePreview[]
  localCounts: Record<string, number>
  backupNewestChange: string | null
  localNewestChange: string | null
  /** O backup é mais antigo que as últimas alterações deste aparelho. */
  backupIsOlder: boolean
  /** Backup feito neste mesmo banco (mesmo dispositivo/instalação). */
  sameInstance: boolean
  fileBytesTotal: number
}

export const TABLE_LABEL: Record<DataTableName | "files", string> = {
  entities: "Titulares",
  companies: "Empresas",
  accounts: "Contas",
  cards: "Cartões",
  cardStatements: "Faturas",
  categories: "Categorias",
  transactions: "Lançamentos",
  recurrences: "Recorrências",
  budgets: "Orçamentos",
  goals: "Metas",
  allocations: "Planejamento do saldo",
  assets: "Bens",
  debts: "Dívidas",
  fiscalInvoices: "Notas fiscais",
  contracts: "Contratos",
  documents: "Documentos",
  links: "Vínculos",
  obligations: "Agenda",
  files: "Arquivos do cofre",
}

type Row = { id: string; updatedAt?: string }

function classify(backupRows: Row[], local: Map<string, Row>) {
  let novos = 0
  let iguais = 0
  let maisRecentesNoBackup = 0
  let maisRecentesAqui = 0
  for (const r of backupRows) {
    const l = local.get(r.id)
    if (!l) novos++
    else if ((l.updatedAt ?? "") === (r.updatedAt ?? "")) iguais++
    else if ((r.updatedAt ?? "") > (l.updatedAt ?? "")) maisRecentesNoBackup++
    else maisRecentesAqui++
  }
  return { novos, iguais, maisRecentesNoBackup, maisRecentesAqui }
}

const newest = (rows: Row[]) => rows.reduce<string | null>((acc, r) => (r.updatedAt && (!acc || r.updatedAt > acc) ? r.updatedAt : acc), null)

export async function previewRestore(db: MeuBolsoDB, contents: BackupContents): Promise<RestorePreview> {
  const tables: TablePreview[] = []
  const localCounts: Record<string, number> = {}
  let backupNewest: string | null = null
  let localNewest: string | null = null

  for (const t of DATA_TABLES) {
    const localRows = (await db.table(t).toArray()) as Row[]
    localCounts[t] = localRows.length
    const backupRows = contents.tables[t] as Row[]
    tables.push({ table: t, total: backupRows.length, ...classify(backupRows, new Map(localRows.map((r) => [r.id, r]))) })
    const bn = newest(backupRows)
    const ln = newest(localRows)
    if (bn && (!backupNewest || bn > backupNewest)) backupNewest = bn
    if (ln && (!localNewest || ln > localNewest)) localNewest = ln
  }

  const localFileIds = new Set((await db.files.toCollection().primaryKeys()) as string[])
  localCounts.files = localFileIds.size
  const withBytes = contents.fileMetas.filter((f) => contents.fileBytes.has(f.id))
  tables.push({
    table: "files",
    total: withBytes.length,
    novos: withBytes.filter((f) => !localFileIds.has(f.id)).length,
    iguais: withBytes.filter((f) => localFileIds.has(f.id)).length,
    maisRecentesNoBackup: 0,
    maisRecentesAqui: 0,
  })

  const instance = (await db.settings.get("dbInstanceId"))?.value
  let fileBytesTotal = 0
  for (const v of contents.fileBytes.values()) fileBytesTotal += v.blob.length

  return {
    tables,
    localCounts,
    backupNewestChange: backupNewest,
    localNewestChange: localNewest,
    backupIsOlder: !!(localNewest && backupNewest && backupNewest < localNewest),
    sameInstance: !!instance && instance === contents.manifest.dbInstanceId,
    fileBytesTotal,
  }
}

export interface RestoreResult {
  written: number
  skipped: number
}

export async function applyRestore(db: MeuBolsoDB, contents: BackupContents, mode: RestoreMode): Promise<RestoreResult> {
  // Prepara tudo FORA da transação (o IndexedDB fecha transações ociosas).
  const fileRecords: FileRecord[] = []
  for (const meta of contents.fileMetas) {
    const bytes = contents.fileBytes.get(meta.id)
    if (!bytes) continue // backup só de dados: arquivo não incluído
    fileRecords.push({
      ...meta,
      blob: new Blob([bytes.blob as BlobPart], { type: meta.mime }),
      thumb: bytes.thumb ? new Blob([bytes.thumb as BlobPart], { type: "image/jpeg" }) : null,
    })
  }
  const includesFiles = contents.manifest.kind === "completo"

  let written = 0
  let skipped = 0
  const allTables = [...DATA_TABLES.map((t) => db.table(t)), db.files]

  await db.transaction("rw", allTables, async () => {
    if (mode === "substituir") {
      for (const t of DATA_TABLES) {
        await db.table(t).clear()
        const rows = contents.tables[t]
        if (rows.length) await db.table(t).bulkAdd(rows)
        written += rows.length
      }
      // Backup só de dados não apaga os arquivos já guardados neste aparelho.
      if (includesFiles) await db.files.clear()
      if (fileRecords.length) await db.files.bulkPut(fileRecords)
      written += fileRecords.length
      return
    }

    for (const t of DATA_TABLES) {
      const table = db.table(t)
      const rows = contents.tables[t] as Row[]
      if (!rows.length) continue
      const existing = (await table.bulkGet(rows.map((r) => r.id))) as (Row | undefined)[]
      const toPut = rows.filter((r, i) => {
        const l = existing[i]
        const take = !l || (r.updatedAt ?? "") > (l.updatedAt ?? "")
        if (!take) skipped++
        return take
      })
      if (toPut.length) await table.bulkPut(toPut)
      written += toPut.length
    }
    const existingFiles = new Set(
      ((await db.files.bulkGet(fileRecords.map((f) => f.id))) as (FileRecord | undefined)[])
        .filter(Boolean)
        .map((f) => f!.id),
    )
    const newFiles = fileRecords.filter((f) => !existingFiles.has(f.id))
    skipped += fileRecords.length - newFiles.length
    if (newFiles.length) await db.files.bulkAdd(newFiles)
    written += newFiles.length
  })

  return { written, skipped }
}
