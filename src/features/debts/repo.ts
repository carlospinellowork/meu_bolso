import { db } from "@/db/database"
import { createRecord, updateRecord } from "@/db/repo"
import type { Debt } from "@/db/types"
import { createRecurring, emptyDraft } from "@/features/transactions/repo"
import type { Cents } from "@/lib/money"
import { todayISO } from "@/lib/dates"
import { applyInstallmentPayment, lastInstallmentMonth, nextDueDate } from "./logic"

export type DebtDraft = Omit<Debt, "id" | "createdAt" | "updatedAt" | "archivedAt" | "recurrenceId">

/** Cria a despesa recorrente das parcelas restantes e devolve o id da recorrência. */
async function createInstallmentRecurrence(debt: DebtDraft): Promise<string | null> {
  const endMonth = lastInstallmentMonth(debt)
  if (!endMonth || debt.installmentCents <= 0) return null
  const before = new Set((await db.recurrences.toArray()).map((r) => r.id))
  const draft = {
    ...emptyDraft("expense", debt.entityId, nextDueDate(debt.dueDay)),
    amountCents: debt.installmentCents,
    description: debt.name,
    categoryId: "cat-financiamento",
    status: "planned" as const,
  }
  await createRecurring(draft, endMonth)
  const created = (await db.recurrences.toArray()).find((r) => !before.has(r.id))
  return created?.id ?? null
}

export async function saveDebt(id: string | null, draft: DebtDraft, createRecurrence: boolean): Promise<void> {
  if (id) {
    await updateRecord(db.debts, id, draft)
    return
  }
  const recurrenceId = createRecurrence ? await createInstallmentRecurrence(draft) : null
  await createRecord<Debt>(db.debts, { ...draft, recurrenceId })
}

export async function deleteDebt(id: string): Promise<void> {
  await db.transaction("rw", db.debts, db.links, async () => {
    await db.links.where("[targetType+targetId]").equals(["debt", id]).delete()
    await db.debts.delete(id)
  })
}

/** Registra uma parcela paga: +1 parcela e saldo reduzido pelo valor amortizado. */
export async function registerPaidInstallment(debt: Debt, amortizedCents: Cents): Promise<void> {
  const next = applyInstallmentPayment(debt, amortizedCents)
  await updateRecord(db.debts, debt.id, { ...next, balanceAt: todayISO() })
}
