import Dexie, { type Table } from "dexie"
import { DEFAULT_CATEGORIES, PREVIOUS_CATEGORY_COLORS } from "./catalog"
import {
  PF_ENTITY_ID,
  type Account,
  type Allocation,
  type Asset,
  type Budget,
  type Card,
  type CardStatement,
  type Category,
  type Company,
  type Contract,
  type Debt,
  type DocumentRecord,
  type Entity,
  type FileRecord,
  type FiscalInvoice,
  type Goal,
  type Link,
  type Obligation,
  type Recurrence,
  type Setting,
  type Transaction,
} from "./types"

export const DB_NAME = "meu-bolso"

export class MeuBolsoDB extends Dexie {
  entities!: Table<Entity, string>
  companies!: Table<Company, string>
  accounts!: Table<Account, string>
  cards!: Table<Card, string>
  cardStatements!: Table<CardStatement, string>
  categories!: Table<Category, string>
  transactions!: Table<Transaction, string>
  recurrences!: Table<Recurrence, string>
  budgets!: Table<Budget, string>
  goals!: Table<Goal, string>
  allocations!: Table<Allocation, string>
  assets!: Table<Asset, string>
  debts!: Table<Debt, string>
  fiscalInvoices!: Table<FiscalInvoice, string>
  contracts!: Table<Contract, string>
  documents!: Table<DocumentRecord, string>
  files!: Table<FileRecord, string>
  links!: Table<Link, string>
  obligations!: Table<Obligation, string>
  settings!: Table<Setting, string>

  constructor(name = DB_NAME) {
    super(name)

    // Migrações versionadas: NUNCA altere uma versão já publicada.
    // Para mudar o esquema, adicione this.version(N+1).stores({...}).upgrade(...)
    this.version(1).stores({
      entities: "id, type",
      companies: "id, entityId",
      accounts: "id, entityId",
      cards: "id, entityId",
      cardStatements: "id, cardId, [cardId+month]",
      categories: "id, kind, systemKey",
      transactions:
        "id, date, entityId, type, categoryId, accountId, toAccountId, cardId, statementMonth, recurrenceId, installmentGroupId",
      recurrences: "id, entityId",
      budgets: "id, month, [categoryId+month]",
      goals: "id, systemKey",
      allocations: "id, month",
      assets: "id, entityId",
      debts: "id, entityId",
      fiscalInvoices: "id, companyId, issueDate",
      contracts: "id, entityId, endDate",
      documents: "id, category, docType, entityId, expiryDate, periodRef, yearRef, updatedAt",
      files: "id, documentId, sha256",
      links: "id, documentId, [targetType+targetId]",
      obligations: "id, dueDate, kind, ruleKey, [sourceTable+sourceId]",
      settings: "key",
    })

    // v2: nova identidade visual — recolore as categorias padrão ainda com a cor original.
    this.version(2)
      .stores({})
      .upgrade(async (tx) => {
        const byId = new Map(DEFAULT_CATEGORIES.map((c) => [c.id, c.color]))
        await tx
          .table("categories")
          .toCollection()
          .modify((c: { id: string; color: string }) => {
            const prev = PREVIOUS_CATEGORY_COLORS[c.id]
            const next = byId.get(c.id)
            if (prev && next && c.color?.toUpperCase() === prev.toUpperCase()) c.color = next
          })
      })

    this.on("populate", (tx) => {
      const now = new Date().toISOString()
      tx.table("entities").add({
        id: PF_ENTITY_ID,
        type: "pf",
        name: "Pessoa física",
        createdAt: now,
        updatedAt: now,
      })
      tx.table("categories").bulkAdd(
        DEFAULT_CATEGORIES.map((c) => ({ ...c, createdAt: now, updatedAt: now })),
      )
      tx.table("settings").bulkAdd([
        { key: "dbInstanceId", value: crypto.randomUUID() },
        { key: "createdAt", value: now },
      ])
    })

    // Outra aba abriu uma versão mais nova do banco: fecha esta conexão e pede recarga.
    this.on("versionchange", () => {
      this.close()
      if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent("meubolso:db-outdated"))
      }
      return false
    })
  }
}

/** Ordem usada em backup/restauração. `files` fica por último (Blobs). */
export const DATA_TABLES = [
  "entities",
  "companies",
  "accounts",
  "cards",
  "cardStatements",
  "categories",
  "transactions",
  "recurrences",
  "budgets",
  "goals",
  "allocations",
  "assets",
  "debts",
  "fiscalInvoices",
  "contracts",
  "documents",
  "links",
  "obligations",
] as const
export type DataTableName = (typeof DATA_TABLES)[number]

/**
 * Instância única. O Dexie só abre o IndexedDB no primeiro uso, então importar
 * este módulo durante a pré-renderização estática (sem IndexedDB) é seguro.
 */
export const db = new MeuBolsoDB()
