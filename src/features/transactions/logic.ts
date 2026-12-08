// Regras puras de movimentações (sem acesso a banco) — testáveis.
import { addMonths, addMonthsYM, daysInMonth, makeDate, monthOf, type ISODate, type YearMonth } from "@/lib/dates"
import { splitCents, type Cents } from "@/lib/money"
import type { Account, Card, CardStatement, Recurrence, Transaction } from "@/db/types"

/** Mês de vencimento da fatura em que uma compra no cartão entra. */
export function statementMonthFor(purchaseDate: ISODate, card: Pick<Card, "closingDay" | "dueDay">): YearMonth {
  const purchaseMonth = monthOf(purchaseDate)
  const day = Number(purchaseDate.slice(8, 10))
  // Compra após o fechamento entra no ciclo seguinte.
  const closingMonth = day > card.closingDay ? addMonthsYM(purchaseMonth, 1) : purchaseMonth
  // Se o vencimento é antes (ou no dia) do fechamento, a fatura vence no mês seguinte ao fechamento.
  return card.dueDay <= card.closingDay ? addMonthsYM(closingMonth, 1) : closingMonth
}

export function statementDueDate(month: YearMonth, dueDay: number): ISODate {
  const [y, m] = month.split("-").map(Number)
  return makeDate(y, m, Math.min(dueDay, daysInMonth(y, m)))
}

export function statementClosingDate(month: YearMonth, card: Pick<Card, "closingDay" | "dueDay">): ISODate {
  const closingMonth = card.dueDay <= card.closingDay ? addMonthsYM(month, -1) : month
  const [y, m] = closingMonth.split("-").map(Number)
  return makeDate(y, m, Math.min(card.closingDay, daysInMonth(y, m)))
}

export interface InstallmentInput {
  totalCents: Cents
  count: number
  firstDate: ISODate
  description: string
}

/** Gera as parcelas (valor dividido, mês a mês, sem "transbordar" o dia). */
export function buildInstallments(input: InstallmentInput) {
  const amounts = splitCents(input.totalCents, input.count)
  const day = Number(input.firstDate.slice(8, 10))
  return amounts.map((amountCents, i) => ({
    n: i + 1,
    total: input.count,
    amountCents,
    date: addMonths(input.firstDate, i, day),
    description: `${input.description} (${i + 1}/${input.count})`,
  }))
}

/** Meses que uma recorrência ainda precisa gerar até o horizonte informado. */
export function pendingRecurrenceMonths(rec: Recurrence, horizon: YearMonth): YearMonth[] {
  if (!rec.active || rec.archivedAt) return []
  const start = rec.lastGeneratedMonth ? addMonthsYM(rec.lastGeneratedMonth, 1) : rec.startMonth
  const end = rec.endMonth && rec.endMonth < horizon ? rec.endMonth : horizon
  const months: YearMonth[] = []
  for (let m = start; m <= end; m = addMonthsYM(m, 1)) {
    months.push(m)
    if (months.length > 240) break
  }
  return months
}

export function recurrenceDate(month: YearMonth, day: number): ISODate {
  const [y, m] = month.split("-").map(Number)
  return makeDate(y, m, Math.min(day, daysInMonth(y, m)))
}

export interface MonthTotals {
  income: Cents
  expense: Cents
  balance: Cents
}

/** Totais por mês (pela data do lançamento). Transferências não entram. */
export function monthTotals(txs: Transaction[], month: YearMonth, entityId?: string): MonthTotals {
  let income = 0
  let expense = 0
  for (const t of txs) {
    if (t.archivedAt || monthOf(t.date) !== month) continue
    if (entityId && t.entityId !== entityId) continue
    if (t.type === "income") income += t.amountCents
    else if (t.type === "expense") expense += t.amountCents
  }
  return { income, expense, balance: income - expense }
}

/**
 * Saldo de uma conta: saldo inicial + entradas − saídas (somente lançamentos
 * pagos e sem cartão) ± transferências − faturas pagas a partir da conta.
 */
export function accountBalance(
  account: Account,
  txs: Transaction[],
  statements: CardStatement[] = [],
  until?: ISODate,
): Cents {
  let bal = account.openingBalanceCents
  for (const t of txs) {
    if (t.archivedAt || t.status !== "paid" || t.cardId) continue
    if (t.date < account.openingDate) continue
    if (until && t.date > until) continue
    if (t.type === "income" && t.accountId === account.id) bal += t.amountCents
    else if (t.type === "expense" && t.accountId === account.id) bal -= t.amountCents
    else if (t.type === "transfer") {
      if (t.accountId === account.id) bal -= t.amountCents
      if (t.toAccountId === account.id) bal += t.amountCents
    }
  }
  for (const s of statements) {
    if (s.paidFromAccountId === account.id && s.paidAmountCents && s.paidAt && s.paidAt >= account.openingDate) {
      if (!until || s.paidAt <= until) bal -= s.paidAmountCents
    }
  }
  return bal
}

export function statementTotal(txs: Transaction[], cardId: string, month: YearMonth): Cents {
  let total = 0
  for (const t of txs) {
    if (t.archivedAt || t.cardId !== cardId || t.statementMonth !== month) continue
    if (t.type === "expense") total += t.amountCents
    else if (t.type === "income") total -= t.amountCents // estorno
  }
  return total
}

/**
 * Próxima data de salário, inferida do dia do último lançamento de salário/pró-labore.
 * Sem histórico, usa o dia 30 (comportamento do app original).
 */
export function nextPaydayDate(txs: Transaction[], salaryCategoryIds: string[], today: ISODate): ISODate {
  const salaryTx = txs
    .filter((t) => !t.archivedAt && t.type === "income" && t.categoryId && salaryCategoryIds.includes(t.categoryId))
    .sort((a, b) => (a.date < b.date ? 1 : -1))
  const payday = salaryTx.length ? Number(salaryTx[0].date.slice(8, 10)) : 30
  const tMonth = monthOf(today)
  const thisMonthDate = recurrenceDate(tMonth, payday)
  return thisMonthDate > today ? thisMonthDate : recurrenceDate(addMonthsYM(tMonth, 1), payday)
}
