import type { Transaction } from "@/db/types"
import { addMonthsYM, diffDays, type ISODate, type YearMonth } from "@/lib/dates"
import type { Cents } from "@/lib/money"
import { monthTotals, nextPaydayDate } from "@/features/transactions/logic"

export interface DashboardSummary {
  income: Cents
  expense: Cents
  monthBalance: Cents
  nextMonthExpense: Cents
  /** Receita − despesas do mês − despesas do mês seguinte (contas pagas com a renda atual). */
  projected: Cents
  allocated: Cents
  free: Cents
  allocatedPct: number
  nextPayday: ISODate
  daysToPayday: number
  safeDaily: Cents
}

/** Cálculos do painel (mesma lógica do app original, agora em centavos e testável). */
export function summarize(
  txs: Transaction[],
  month: YearMonth,
  allocatedCents: Cents,
  salaryCategoryIds: string[],
  today: ISODate,
  entityId?: string,
): DashboardSummary {
  const cur = monthTotals(txs, month, entityId)
  const next = monthTotals(txs, addMonthsYM(month, 1), entityId)
  const projected = cur.income - cur.expense - next.expense
  const free = projected - allocatedCents
  const nextPayday = nextPaydayDate(txs, salaryCategoryIds, today)
  const daysToPayday = Math.max(1, diffDays(today, nextPayday))
  return {
    income: cur.income,
    expense: cur.expense,
    monthBalance: cur.balance,
    nextMonthExpense: next.expense,
    projected,
    allocated: allocatedCents,
    free,
    allocatedPct: projected > 0 ? Math.min(100, (allocatedCents / projected) * 100) : 0,
    nextPayday,
    daysToPayday,
    safeDaily: free > 0 ? Math.floor(free / daysToPayday) : 0,
  }
}

export interface MonthPoint {
  month: YearMonth
  income: Cents
  expense: Cents
}

export function lastMonthsSeries(txs: Transaction[], current: YearMonth, count: number, entityId?: string): MonthPoint[] {
  const out: MonthPoint[] = []
  for (let i = count - 1; i >= 0; i--) {
    const m = addMonthsYM(current, -i)
    const t = monthTotals(txs, m, entityId)
    out.push({ month: m, income: t.income, expense: t.expense })
  }
  return out
}
