import { db } from "@/db/database"
import { createRecord, updateRecord } from "@/db/repo"
import type { Company, Obligation, ObligationKind } from "@/db/types"
import { todayISO, type ISODate } from "@/lib/dates"
import type { Cents } from "@/lib/money"
import { createTransaction } from "@/features/transactions/repo"
import { dasCompetence } from "./logic"

export interface ManualObligationInput {
  title: string
  kind: ObligationKind
  dueDate: ISODate
  amountCents?: Cents | null
  notes?: string
}

export async function createManualObligation(input: ManualObligationInput): Promise<Obligation> {
  return createRecord<Obligation>(db.obligations, {
    title: input.title.trim(),
    kind: input.kind,
    dueDate: input.dueDate,
    amountCents: input.amountCents ?? null,
    notes: input.notes?.trim() || undefined,
    origin: "manual",
    confirmation: "confirmada",
    entityId: null,
  })
}

/** Qualquer edição atualiza `updatedAt`, o que protege a obrigação de ser sobrescrita pela sincronização. */
export async function updateObligation(id: string, patch: Partial<ManualObligationInput>): Promise<void> {
  const clean: Partial<Obligation> = { ...patch }
  if (patch.title !== undefined) clean.title = patch.title.trim()
  if (patch.notes !== undefined) clean.notes = patch.notes.trim() || undefined
  await updateRecord(db.obligations, id, clean)
}

export async function completeObligation(id: string, doneAt: ISODate = todayISO()): Promise<void> {
  await updateRecord(db.obligations, id, { doneAt })
}

export async function undoObligation(id: string): Promise<void> {
  await updateRecord(db.obligations, id, { doneAt: null })
}

export async function deleteManualObligation(o: Obligation): Promise<void> {
  if (o.origin !== "manual") throw new Error("Só tarefas manuais podem ser excluídas.")
  await db.obligations.delete(o.id)
}

/** Descrição do lançamento de pagamento do DAS. */
export function dasPaymentDescription(o: Pick<Obligation, "ruleKey" | "title">): string {
  const c = dasCompetence(o)
  if (!c) return o.title
  const [y, m] = c.split("-")
  return `DAS-MEI ${m}/${y}`
}

/** Conclui a obrigação e lança a despesa do DAS na empresa (categoria cat-das, natureza imposto). */
export async function registerDasPayment(
  o: Obligation,
  company: Pick<Company, "entityId">,
  payment: { date: ISODate; amountCents: Cents; accountId?: string | null },
): Promise<void> {
  await createTransaction({
    entityId: company.entityId,
    type: "expense",
    amountCents: payment.amountCents,
    date: payment.date,
    description: dasPaymentDescription(o),
    categoryId: "cat-das",
    accountId: payment.accountId ?? null,
    status: "paid",
    pjNature: "imposto",
  })
  await db.obligations.update(o.id, {
    doneAt: payment.date,
    amountCents: payment.amountCents,
    updatedAt: new Date().toISOString(),
  })
}
