import { db } from "@/db/database"
import { buildRecord, createRecord, updateRecord } from "@/db/repo"
import { describeStorageError } from "@/db/storage"
import type { Card, Recurrence, Transaction } from "@/db/types"
import { addMonths, addMonthsYM, currentMonth, monthOf, monthRange, todayISO, type ISODate, type YearMonth } from "@/lib/dates"
import { newId } from "@/lib/ids"
import { buildInstallments, pendingRecurrenceMonths, recurrenceDate, statementMonthFor } from "./logic"

export type TxDraft = Omit<Transaction, "id" | "createdAt" | "updatedAt">

/** Até quantos meses à frente os lançamentos recorrentes ficam visíveis como previstos. */
export const RECURRENCE_HORIZON_MONTHS = 3

async function withStatementMonth(draft: TxDraft): Promise<TxDraft> {
  if (!draft.cardId) return { ...draft, statementMonth: null }
  const card = (await db.cards.get(draft.cardId)) as Card | undefined
  if (!card) return { ...draft, cardId: null, statementMonth: null }
  return { ...draft, statementMonth: draft.statementMonth ?? statementMonthFor(draft.date, card), accountId: null }
}

export async function createTransaction(draft: TxDraft): Promise<Transaction> {
  return createRecord(db.transactions, await withStatementMonth(draft))
}

/** Compra/conta parcelada: o valor total é dividido em N lançamentos ligados. */
export async function createInstallments(draft: TxDraft, count: number): Promise<void> {
  const groupId = newId()
  const parts = buildInstallments({
    totalCents: draft.amountCents,
    count,
    firstDate: draft.date,
    description: draft.description,
  })
  const card = draft.cardId ? await db.cards.get(draft.cardId) : undefined
  const firstStatement = card ? statementMonthFor(draft.date, card) : null
  const records = parts.map((p, i) =>
    buildRecord<Transaction>({
      ...draft,
      amountCents: p.amountCents,
      date: p.date,
      description: p.description,
      installmentGroupId: groupId,
      installmentN: p.n,
      installmentTotal: p.total,
      status: p.date <= todayISO() ? draft.status : "planned",
      // No cartão, cada parcela cai numa fatura seguinte.
      statementMonth: firstStatement ? addMonthsYM(firstStatement, i) : null,
      accountId: card ? null : draft.accountId,
    }),
  )
  try {
    await db.transactions.bulkAdd(records)
  } catch (err) {
    throw describeStorageError(err)
  }
}

/** Cria uma recorrência mensal e já gera os lançamentos até o horizonte. */
export async function createRecurring(draft: TxDraft, endMonth: YearMonth | null): Promise<Recurrence> {
  if (draft.type === "transfer") throw new Error("Transferências não podem ser recorrentes.")
  const rec = await createRecord<Recurrence>(db.recurrences, {
    entityId: draft.entityId,
    type: draft.type,
    description: draft.description,
    amountCents: draft.amountCents,
    categoryId: draft.categoryId ?? null,
    accountId: draft.accountId ?? null,
    cardId: draft.cardId ?? null,
    pjNature: draft.pjNature ?? null,
    dayOfMonth: Number(draft.date.slice(8, 10)),
    startMonth: monthOf(draft.date),
    endMonth,
    lastGeneratedMonth: null,
    active: true,
  })
  await generateRecurrence(rec, draft.status)
  return rec
}

async function generateRecurrence(rec: Recurrence, firstStatus?: Transaction["status"]) {
  const horizon = addMonthsYM(currentMonth(), RECURRENCE_HORIZON_MONTHS)
  const months = pendingRecurrenceMonths(rec, horizon)
  if (!months.length) return
  const today = todayISO()
  const card = rec.cardId ? await db.cards.get(rec.cardId) : undefined
  const records = months.map((m, i) => {
    const date = recurrenceDate(m, rec.dayOfMonth)
    return buildRecord<Transaction>({
      entityId: rec.entityId,
      type: rec.type,
      amountCents: rec.amountCents,
      date,
      description: rec.description,
      categoryId: rec.categoryId ?? null,
      accountId: card ? null : rec.accountId ?? null,
      cardId: card ? card.id : null,
      statementMonth: card ? statementMonthFor(date, card) : null,
      status: i === 0 && firstStatus ? firstStatus : date <= today ? "paid" : "planned",
      recurrenceId: rec.id,
      recurrenceMonth: m,
      pjNature: rec.pjNature ?? null,
    })
  })
  await db.transaction("rw", db.transactions, db.recurrences, async () => {
    await db.transactions.bulkAdd(records)
    await db.recurrences.update(rec.id, {
      lastGeneratedMonth: months[months.length - 1],
      updatedAt: new Date().toISOString(),
    })
  })
}

/** Executado ao abrir o app: completa os meses das recorrências ativas. */
export async function generateAllRecurrences(): Promise<void> {
  const recs = await db.recurrences.toArray()
  for (const r of recs) await generateRecurrence(r)
}

export async function updateTransaction(id: string, patch: Partial<TxDraft>): Promise<void> {
  const current = await db.transactions.get(id)
  if (!current) return
  const merged = await withStatementMonth({ ...current, ...patch, statementMonth: patch.cardId !== undefined || patch.date ? null : current.statementMonth })
  await updateRecord(db.transactions, id, merged)
}

/**
 * Edita a série: atualiza a recorrência e todos os lançamentos PREVISTOS a partir
 * da data informada. Lançamentos já pagos ficam como estão (histórico).
 */
export async function updateRecurrenceFrom(txId: string, patch: Partial<TxDraft>): Promise<void> {
  const tx = await db.transactions.get(txId)
  if (!tx?.recurrenceId) return updateTransaction(txId, patch)
  const recId = tx.recurrenceId
  const now = new Date().toISOString()
  const recPatch: Partial<Recurrence> = { updatedAt: now }
  if (patch.amountCents !== undefined) recPatch.amountCents = patch.amountCents
  if (patch.description !== undefined) recPatch.description = patch.description
  if (patch.categoryId !== undefined) recPatch.categoryId = patch.categoryId
  if (patch.accountId !== undefined) recPatch.accountId = patch.accountId
  if (patch.date) recPatch.dayOfMonth = Number(patch.date.slice(8, 10))
  await db.transaction("rw", db.transactions, db.recurrences, async () => {
    await db.recurrences.update(recId, recPatch)
    const future = await db.transactions
      .where("recurrenceId")
      .equals(recId)
      .filter((t) => t.date >= tx.date && (t.id === txId || t.status === "planned"))
      .toArray()
    for (const t of future) {
      const date = patch.date ? recurrenceDate(monthOf(t.date), Number(patch.date.slice(8, 10))) : t.date
      await db.transactions.update(t.id, {
        amountCents: patch.amountCents ?? t.amountCents,
        description: patch.description ?? t.description,
        categoryId: patch.categoryId !== undefined ? patch.categoryId : t.categoryId,
        accountId: patch.accountId !== undefined ? patch.accountId : t.accountId,
        date,
        status: t.id === txId && patch.status ? patch.status : t.status,
        updatedAt: now,
      })
    }
  })
}

export async function deleteTransaction(id: string): Promise<void> {
  await db.transactions.delete(id)
}

/** Encerra a série: apaga os previstos a partir desta data e desativa a recorrência. */
export async function endRecurrenceFrom(txId: string): Promise<void> {
  const tx = await db.transactions.get(txId)
  if (!tx?.recurrenceId) return deleteTransaction(txId)
  const recId = tx.recurrenceId
  await db.transaction("rw", db.transactions, db.recurrences, async () => {
    const ids = await db.transactions
      .where("recurrenceId")
      .equals(recId)
      .filter((t) => t.date >= tx.date && (t.id === txId || t.status === "planned"))
      .primaryKeys()
    await db.transactions.bulkDelete(ids)
    await db.recurrences.update(recId, {
      active: false,
      endMonth: addMonthsYM(monthOf(tx.date), -1),
      updatedAt: new Date().toISOString(),
    })
  })
}

export async function deleteInstallmentGroup(groupId: string): Promise<void> {
  const ids = await db.transactions.where("installmentGroupId").equals(groupId).primaryKeys()
  await db.transactions.bulkDelete(ids)
}

export async function setStatus(id: string, status: Transaction["status"]): Promise<void> {
  await updateRecord(db.transactions, id, { status })
}

/** Repete um lançamento existente nos próximos N meses (cópias independentes). */
export async function repeatTransaction(id: string, months: number): Promise<number> {
  const tx = await db.transactions.get(id)
  if (!tx) return 0
  const day = Number(tx.date.slice(8, 10))
  const card = tx.cardId ? await db.cards.get(tx.cardId) : undefined
  const records = Array.from({ length: months }, (_, i) => {
    const date = addMonths(tx.date, i + 1, day)
    return buildRecord<Transaction>({
      ...stripMeta(tx),
      date,
      status: "planned",
      statementMonth: card ? statementMonthFor(date, card) : null,
      recurrenceId: null,
      recurrenceMonth: null,
      installmentGroupId: null,
      installmentN: null,
      installmentTotal: null,
    })
  })
  await db.transactions.bulkAdd(records)
  return records.length
}

/** Copia os lançamentos de um mês para os N meses seguintes. */
export async function replicateMonth(
  sourceMonth: YearMonth,
  type: "income" | "expense" | "all",
  months: number,
): Promise<number> {
  const { start, end } = monthRange(sourceMonth)
  const source = await db.transactions
    .where("date")
    .between(start, end, true, true)
    .filter((t) => !t.archivedAt && t.type !== "transfer" && (type === "all" || t.type === type))
    .toArray()
  const cards = new Map((await db.cards.toArray()).map((c) => [c.id, c]))
  const records: Transaction[] = []
  for (const tx of source) {
    const day = Number(tx.date.slice(8, 10))
    for (let i = 1; i <= months; i++) {
      const date = addMonths(tx.date, i, day)
      const card = tx.cardId ? cards.get(tx.cardId) : undefined
      records.push(
        buildRecord<Transaction>({
          ...stripMeta(tx),
          date,
          status: "planned",
          statementMonth: card ? statementMonthFor(date, card) : null,
          recurrenceId: null,
          recurrenceMonth: null,
          installmentGroupId: null,
          installmentN: null,
          installmentTotal: null,
        }),
      )
    }
  }
  await db.transactions.bulkAdd(records)
  return records.length
}

function stripMeta(tx: Transaction): TxDraft {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { id, createdAt, updatedAt, ...rest } = tx
  return rest
}

export function emptyDraft(type: Transaction["type"], entityId: string, date: ISODate = todayISO()): TxDraft {
  return {
    entityId,
    type,
    amountCents: 0,
    date,
    description: "",
    categoryId: null,
    accountId: null,
    toAccountId: null,
    cardId: null,
    statementMonth: null,
    status: date <= todayISO() ? "paid" : "planned",
  }
}
