import type { Debt } from "@/db/types"
import { addMonthsYM, daysInMonth, makeDate, todayISO, type ISODate, type YearMonth } from "@/lib/dates"
import type { Cents } from "@/lib/money"

export function remainingInstallments(d: Pick<Debt, "installmentsTotal" | "installmentsPaid">): number {
  return Math.max(0, d.installmentsTotal - d.installmentsPaid)
}

/** Mês previsto da última parcela (hoje + parcelas restantes); null se já quitada. */
export function payoffMonth(d: Pick<Debt, "installmentsTotal" | "installmentsPaid">, today: ISODate = todayISO()): YearMonth | null {
  const rem = remainingInstallments(d)
  if (rem === 0) return null
  return addMonthsYM(today.slice(0, 7), rem)
}

/** Próxima data de vencimento a partir de hoje (hoje conta como vencimento). */
export function nextDueDate(dueDay: number, today: ISODate = todayISO()): ISODate {
  const ym = today.slice(0, 7)
  const [y, m] = ym.split("-").map(Number)
  const thisMonth = makeDate(y, m, Math.min(dueDay, daysInMonth(y, m)))
  if (thisMonth >= today) return thisMonth
  const next = addMonthsYM(ym, 1)
  const [ny, nm] = next.split("-").map(Number)
  return makeDate(ny, nm, Math.min(dueDay, daysInMonth(ny, nm)))
}

/** Mês da última parcela contando a partir da próxima data de vencimento. */
export function lastInstallmentMonth(d: Pick<Debt, "installmentsTotal" | "installmentsPaid" | "dueDay">, today: ISODate = todayISO()): YearMonth | null {
  const rem = remainingInstallments(d)
  if (rem === 0) return null
  return addMonthsYM(nextDueDate(d.dueDay, today).slice(0, 7), rem - 1)
}

/** Aplica o pagamento de uma parcela: +1 parcela paga e saldo reduzido pelo valor amortizado. */
export function applyInstallmentPayment(
  d: Pick<Debt, "installmentsTotal" | "installmentsPaid" | "balanceCents">,
  amortizedCents: Cents,
): { installmentsPaid: number; balanceCents: Cents } {
  const paid = Math.min(d.installmentsTotal, d.installmentsPaid + 1)
  const balance = Math.max(0, d.balanceCents - Math.max(0, amortizedCents))
  return { installmentsPaid: paid, balanceCents: paid >= d.installmentsTotal ? 0 : balance }
}
