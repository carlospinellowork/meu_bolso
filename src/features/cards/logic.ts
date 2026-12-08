import type { Card, CardStatement, Transaction } from "@/db/types"
import { todayISO, type ISODate, type YearMonth } from "@/lib/dates"
import type { Cents } from "@/lib/money"
import { statementDueDate, statementMonthFor, statementTotal } from "@/features/transactions/logic"

export type StatementState = "paid" | "overdue" | "open"

export function statementState(
  card: Pick<Card, "dueDay">,
  month: YearMonth,
  statement: CardStatement | undefined,
  total: Cents,
  today: ISODate = todayISO(),
): StatementState {
  if (statement?.paidAt) return "paid"
  if (total > 0 && statementDueDate(month, card.dueDay) < today) return "overdue"
  return "open"
}

/** Limite usado: soma das faturas ainda não pagas (inclui parcelas futuras). */
export function usedLimit(txs: Transaction[], cardId: string, statements: CardStatement[]): Cents {
  const paid = new Set(statements.filter((s) => s.cardId === cardId && s.paidAt).map((s) => s.month))
  const months = new Set<YearMonth>()
  for (const t of txs) {
    if (!t.archivedAt && t.cardId === cardId && t.statementMonth) months.add(t.statementMonth)
  }
  let used = 0
  for (const m of months) {
    if (paid.has(m)) continue
    used += Math.max(0, statementTotal(txs, cardId, m))
  }
  return used
}

export function statementPurchases(txs: Transaction[], cardId: string, month: YearMonth): Transaction[] {
  return txs
    .filter((t) => !t.archivedAt && t.cardId === cardId && t.statementMonth === month)
    .sort((a, b) => (a.date < b.date ? 1 : -1))
}

/** Fatura aberta hoje (a que recebe compras feitas hoje). */
export function currentStatementMonth(card: Pick<Card, "closingDay" | "dueDay">, today: ISODate = todayISO()): YearMonth {
  return statementMonthFor(today, card)
}
