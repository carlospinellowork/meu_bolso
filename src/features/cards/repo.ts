import { db } from "@/db/database"
import { createRecord, updateRecord } from "@/db/repo"
import type { Card, CardStatement } from "@/db/types"
import type { Cents } from "@/lib/money"
import { todayISO, type ISODate, type YearMonth } from "@/lib/dates"

export type CardDraft = Omit<Card, "id" | "createdAt" | "updatedAt" | "archivedAt">

export async function saveCard(id: string | null, draft: CardDraft): Promise<void> {
  if (id) await updateRecord(db.cards, id, draft)
  else await createRecord<Card>(db.cards, draft)
}

export async function setCardArchived(id: string, archived: boolean): Promise<void> {
  await updateRecord(db.cards, id, { archivedAt: archived ? new Date().toISOString() : null })
}

export async function cardPurchaseCount(id: string): Promise<number> {
  return db.transactions.where("cardId").equals(id).count()
}

export async function deleteCard(id: string): Promise<void> {
  await db.transaction("rw", db.cards, db.cardStatements, async () => {
    await db.cardStatements.where("cardId").equals(id).delete()
    await db.cards.delete(id)
  })
}

/** Marca a fatura como paga (cria ou atualiza o CardStatement do mês). */
export async function markStatementPaid(
  cardId: string,
  month: YearMonth,
  amountCents: Cents,
  fromAccountId: string | null,
  paidAt: ISODate = todayISO(),
): Promise<void> {
  const existing = await db.cardStatements.where("[cardId+month]").equals([cardId, month]).first()
  const patch = { paidAt, paidFromAccountId: fromAccountId, paidAmountCents: amountCents }
  if (existing) await updateRecord(db.cardStatements, existing.id, patch)
  else await createRecord<CardStatement>(db.cardStatements, { cardId, month, ...patch })
}

export async function undoStatementPaid(cardId: string, month: YearMonth): Promise<void> {
  const existing = await db.cardStatements.where("[cardId+month]").equals([cardId, month]).first()
  if (existing) await updateRecord(db.cardStatements, existing.id, { paidAt: null, paidFromAccountId: null, paidAmountCents: null })
}
