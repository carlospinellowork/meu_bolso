import { db } from "@/db/database"
import { buildRecord, createRecord, updateRecord } from "@/db/repo"
import { PF_ENTITY_ID, type Company, type Entity, type FiscalInvoice, type Transaction } from "@/db/types"
import type { ISODate } from "@/lib/dates"
import type { Cents } from "@/lib/money"
import { createTransaction } from "@/features/transactions/repo"
import { syncObligations } from "@/features/obligations/sync"
import { companyDisplayName } from "./logic"

export type CompanyInput = Omit<Company, "id" | "createdAt" | "updatedAt" | "entityId">

/** Cria a empresa junto com a entidade "pj" e liga as duas. */
export async function createCompany(input: CompanyInput): Promise<Company> {
  const company = await db.transaction("rw", [db.entities, db.companies], async () => {
    const entity = await createRecord<Entity>(db.entities, { type: "pj", name: companyDisplayName(input) })
    return createRecord<Company>(db.companies, { ...input, entityId: entity.id })
  })
  await refreshObligations()
  return company
}

/** Gera já os prazos (DAS/DASN) sem esperar a próxima abertura do app. */
async function refreshObligations(): Promise<void> {
  try {
    await syncObligations()
  } catch {
    // a sincronização também roda ao abrir o app
  }
}

export async function updateCompany(company: Company, input: CompanyInput): Promise<void> {
  await db.transaction("rw", [db.entities, db.companies], async () => {
    await updateRecord(db.companies, company.id, input)
    await updateRecord(db.entities, company.entityId, { name: companyDisplayName(input) })
  })
  await refreshObligations()
}

export interface RevenueInput {
  amountCents: Cents
  date: ISODate
  description: string
  accountId?: string | null
  notes?: string
}

/** Lança um faturamento (entrada na PJ, categoria Faturamento). */
export async function registerRevenue(company: Pick<Company, "entityId">, input: RevenueInput): Promise<Transaction> {
  return createTransaction({
    entityId: company.entityId,
    type: "income",
    amountCents: input.amountCents,
    date: input.date,
    description: input.description,
    categoryId: "cat-faturamento",
    accountId: input.accountId ?? null,
    status: "paid",
    pjNature: "faturamento",
    notes: input.notes,
  })
}

export type PayoutKind = "pro_labore" | "distribuicao_lucros"

export const PAYOUT_LABEL: Record<PayoutKind, string> = {
  pro_labore: "Pró-labore",
  distribuicao_lucros: "Distribuição de lucros",
}

export interface PayoutInput {
  kind: PayoutKind
  amountCents: Cents
  date: ISODate
  pjAccountId?: string | null
  pfAccountId?: string | null
}

/**
 * Pró-labore / distribuição de lucros movem dinheiro da empresa para a pessoa física:
 * grava a saída da PJ (com a natureza) e a entrada correspondente na PF.
 */
export async function registerPayout(company: Pick<Company, "entityId">, input: PayoutInput): Promise<void> {
  const label = PAYOUT_LABEL[input.kind]
  const base = { amountCents: input.amountCents, date: input.date, status: "paid" as const }
  await db.transaction("rw", db.transactions, async () => {
    await db.transactions.bulkAdd([
      buildRecord<Transaction>({
        ...base,
        entityId: company.entityId,
        type: "expense",
        description: label,
        categoryId: "cat-despesas-empresa",
        accountId: input.pjAccountId ?? null,
        pjNature: input.kind,
      }),
      buildRecord<Transaction>({
        ...base,
        entityId: PF_ENTITY_ID,
        type: "income",
        description: `${label} recebido da empresa`,
        categoryId: input.kind === "pro_labore" ? "cat-pro-labore" : "cat-lucros",
        accountId: input.pfAccountId ?? null,
      }),
    ])
  })
}

export type InvoiceInput = Omit<FiscalInvoice, "id" | "createdAt" | "updatedAt" | "companyId">

/**
 * Salva a nota. Com `launchRevenue`, cria também o lançamento de faturamento
 * (data da emissão) e guarda o vínculo em `transactionId`.
 */
export async function saveInvoice(
  company: Pick<Company, "id" | "entityId">,
  input: InvoiceInput,
  opts: { id?: string; launchRevenue?: boolean } = {},
): Promise<FiscalInvoice> {
  let transactionId = input.transactionId ?? null
  if (opts.launchRevenue && !transactionId) {
    const tx = await registerRevenue(company, {
      amountCents: input.amountCents,
      date: input.issueDate,
      description: `NF ${input.number} — ${input.clientName}`,
    })
    transactionId = tx.id
  }
  const data = { ...input, transactionId }
  if (opts.id) {
    await updateRecord(db.fiscalInvoices, opts.id, data)
    return (await db.fiscalInvoices.get(opts.id)) as FiscalInvoice
  }
  return createRecord<FiscalInvoice>(db.fiscalInvoices, { ...data, companyId: company.id })
}

export async function deleteInvoice(id: string): Promise<void> {
  await db.fiscalInvoices.delete(id)
}
