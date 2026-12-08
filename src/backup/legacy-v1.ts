// Importa o backup JSON do app antigo (versão 1.x, quando os dados ficavam no Supabase).
import { LEGACY_CATEGORY_MAP } from "@/db/catalog"
import type { DataTableName } from "@/db/database"
import { PF_ENTITY_ID, type Allocation, type Budget, type Goal, type Transaction } from "@/db/types"
import { toCents } from "@/lib/money"
import { todayISO } from "@/lib/dates"
import { newId } from "@/lib/ids"
import { BACKUP_FORMAT, BACKUP_FORMAT_VERSION, BackupFormatError, type BackupContents } from "./archive"

interface LegacyTx {
  id?: string
  description: string
  amount: number | string
  type: "income" | "expense"
  category: string
  transaction_date: string
  created_at?: string
}
interface LegacyGoal {
  id?: string
  title: string
  target_amount: number | string
  current_amount: number | string
  created_at?: string
}
interface LegacyAllocation {
  id?: string
  description: string
  amount: number | string
  month: string
  created_at?: string
}
interface LegacyBudget {
  id?: string
  category: string
  limit_amount: number | string
  month: string
  created_at?: string
}

export function isLegacyBackup(json: unknown): boolean {
  const j = json as { version?: unknown; transactions?: unknown; goals?: unknown }
  return !!j && typeof j === "object" && Array.isArray(j.transactions) && Array.isArray(j.goals) && !("format" in (j as object))
}

const cat = (name: string) => LEGACY_CATEGORY_MAP[name] ?? "cat-outros"
const ts = (s?: string) => (s && !Number.isNaN(Date.parse(s)) ? new Date(s).toISOString() : new Date().toISOString())
const isDate = (s: unknown): s is string => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s)

/** Converte o JSON antigo no mesmo formato de um backup novo (só dados). Ids antigos são preservados. */
export function convertLegacy(json: unknown): BackupContents {
  if (!isLegacyBackup(json)) throw new BackupFormatError("Arquivo JSON não reconhecido.")
  const j = json as {
    transactions: LegacyTx[]
    goals: LegacyGoal[]
    allocations?: LegacyAllocation[]
    budgets?: LegacyBudget[]
    backupDate?: string
  }
  const today = todayISO()

  const transactions: Transaction[] = j.transactions
    .filter((t) => isDate(t.transaction_date) && (t.type === "income" || t.type === "expense"))
    .map((t) => {
      const created = ts(t.created_at)
      return {
        id: t.id ?? newId(),
        createdAt: created,
        updatedAt: created,
        entityId: PF_ENTITY_ID,
        type: t.type,
        amountCents: Math.abs(toCents(Number(t.amount))),
        date: t.transaction_date,
        description: String(t.description ?? "").slice(0, 200),
        categoryId: cat(t.category),
        status: t.transaction_date <= today ? "paid" : "planned",
      }
    })

  const goals: Goal[] = j.goals.map((g) => {
    const created = ts(g.created_at)
    return {
      id: g.id ?? newId(),
      createdAt: created,
      updatedAt: created,
      title: String(g.title),
      targetCents: toCents(Number(g.target_amount)),
      currentCents: toCents(Number(g.current_amount)),
      systemKey: /reserva/i.test(String(g.title)) ? "reserve" : null,
    }
  })

  const allocations: Allocation[] = (j.allocations ?? []).map((a) => {
    const created = ts(a.created_at)
    return {
      id: a.id ?? newId(),
      createdAt: created,
      updatedAt: created,
      month: a.month,
      description: String(a.description),
      amountCents: toCents(Number(a.amount)),
    }
  })

  const budgets: Budget[] = (j.budgets ?? []).map((b) => {
    const created = ts(b.created_at)
    return {
      id: b.id ?? newId(),
      createdAt: created,
      updatedAt: created,
      categoryId: cat(b.category),
      month: b.month,
      limitCents: toCents(Number(b.limit_amount)),
    }
  })

  const empty = (): Record<string, unknown>[] => []
  const tables = {
    entities: empty(),
    companies: empty(),
    accounts: empty(),
    cards: empty(),
    cardStatements: empty(),
    categories: empty(),
    transactions,
    recurrences: empty(),
    budgets,
    goals,
    allocations,
    assets: empty(),
    debts: empty(),
    fiscalInvoices: empty(),
    contracts: empty(),
    documents: empty(),
    links: empty(),
    obligations: empty(),
  } as unknown as Record<DataTableName, Record<string, unknown>[]>

  return {
    manifest: {
      format: BACKUP_FORMAT,
      formatVersion: BACKUP_FORMAT_VERSION,
      schemaVersion: 1,
      appVersion: "legado-1.x",
      createdAt: ts(j.backupDate),
      kind: "dados",
      counts: {},
      files: [],
    },
    tables,
    fileMetas: [],
    fileBytes: new Map(),
  }
}
