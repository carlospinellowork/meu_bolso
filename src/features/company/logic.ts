// Regras puras da empresa (MEI): faturamento vs limite, resumo do ano, situação do DAS.
import type { Company, FiscalInvoice, Obligation, Transaction } from "@/db/types"
import { addMonthsYM, monthOf, type ISODate, type YearMonth } from "@/lib/dates"
import { isValidCNPJ } from "@/lib/utils"
import type { Cents } from "@/lib/money"
import { dasDueDate } from "@/rules/fiscal/engine"
import { getRuleByKind } from "@/rules/fiscal"

export const DAS_CATEGORY_ID = "cat-das"
export const MEI_LIMIT_WARNING_PCT = 80

const inYear = (t: Transaction, year: number) => t.date.startsWith(`${year}-`) && t.status === "paid"

/** Faturamento = entrada da PJ (ou marcada como faturamento) já recebida. */
export function isRevenue(t: Transaction, pjEntityId: string | null): boolean {
  if (t.type !== "income") return false
  return t.pjNature === "faturamento" || (!!pjEntityId && t.entityId === pjEntityId)
}

export function sumYearRevenue(txs: Transaction[], pjEntityId: string | null, year: number): Cents {
  return txs.filter((t) => inYear(t, year) && isRevenue(t, pjEntityId)).reduce((a, t) => a + t.amountCents, 0)
}

/** 12 posições (jan..dez) com o faturamento de cada mês. */
export function revenueByMonth(txs: Transaction[], pjEntityId: string | null, year: number): Cents[] {
  const out = Array.from({ length: 12 }, () => 0)
  for (const t of txs) {
    if (inYear(t, year) && isRevenue(t, pjEntityId)) out[Number(t.date.slice(5, 7)) - 1] += t.amountCents
  }
  return out
}

export interface LimitInfo {
  limitCents: Cents
  /** Meses considerados no ano (12, ou menos se a empresa abriu no ano). */
  months: number
  proportional: boolean
}

/**
 * Limite do ano. Se a empresa abriu no próprio ano, o limite é proporcional
 * ao número de meses (o mês de abertura conta como mês inteiro).
 */
export function meiLimitForYear(year: number, abertura: ISODate | undefined | null, annualLimitCents: Cents): LimitInfo {
  if (abertura && Number(abertura.slice(0, 4)) === year) {
    const months = 12 - Number(abertura.slice(5, 7)) + 1
    return { limitCents: Math.round((annualLimitCents / 12) * months), months, proportional: months < 12 }
  }
  return { limitCents: annualLimitCents, months: 12, proportional: false }
}

export interface LimitStatus {
  pct: number
  remainingCents: Cents
  level: "ok" | "alerta" | "excedido"
}

export function limitStatus(revenueCents: Cents, limitCents: Cents): LimitStatus {
  const pct = limitCents > 0 ? (revenueCents / limitCents) * 100 : 0
  return {
    pct,
    remainingCents: limitCents - revenueCents,
    level: pct > 100 ? "excedido" : pct >= MEI_LIMIT_WARNING_PCT ? "alerta" : "ok",
  }
}

export interface PJYearSummary {
  revenue: Cents
  proLabore: Cents
  lucros: Cents
  /** Despesas operacionais da empresa (exclui pró-labore, lucros e impostos). */
  expenses: Cents
  taxes: Cents
}

export function pjYearSummary(txs: Transaction[], pjEntityId: string | null, year: number): PJYearSummary {
  const s: PJYearSummary = { revenue: 0, proLabore: 0, lucros: 0, expenses: 0, taxes: 0 }
  for (const t of txs) {
    if (!inYear(t, year)) continue
    if (isRevenue(t, pjEntityId)) s.revenue += t.amountCents
    if (t.type !== "expense") continue
    if (t.pjNature === "pro_labore") s.proLabore += t.amountCents
    else if (t.pjNature === "distribuicao_lucros") s.lucros += t.amountCents
    else if (t.pjNature === "imposto") s.taxes += t.amountCents
    else if (pjEntityId && t.entityId === pjEntityId) s.expenses += t.amountCents
  }
  return s
}

export type DasMonthState = "pago" | "pendente" | "atrasado"
export interface DasMonth {
  competence: YearMonth
  dueDate: ISODate
  state: DasMonthState
}

/** Competência a que um pagamento (despesa cat-das) se refere: texto "MM/AAAA" ou mês anterior ao da data. */
export function dasPaymentCompetence(t: Pick<Transaction, "date" | "description">): YearMonth {
  const m = /(\d{2})\/(\d{4})/.exec(t.description)
  if (m && Number(m[1]) >= 1 && Number(m[1]) <= 12) return `${m[2]}-${m[1]}`
  return addMonthsYM(monthOf(t.date), -1)
}

/** Situação do DAS nas últimas 12 competências (a mais recente é o mês anterior ao atual). */
export function dasMonthGrid(input: {
  today: ISODate
  obligations: Pick<Obligation, "ruleKey" | "doneAt">[]
  transactions: Pick<Transaction, "categoryId" | "status" | "date" | "description">[]
  abertura?: ISODate | null
  months?: number
}): DasMonth[] {
  const rule = getRuleByKind("das")
  if (!rule) return []
  const count = input.months ?? 12
  const paid = new Set<string>()
  for (const o of input.obligations) {
    const m = /^das:(\d{4}-\d{2})$/.exec(o.ruleKey ?? "")
    if (m && o.doneAt) paid.add(m[1])
  }
  for (const t of input.transactions) {
    if (t.categoryId === DAS_CATEGORY_ID && t.status === "paid") paid.add(dasPaymentCompetence(t))
  }
  const last = addMonthsYM(monthOf(input.today), -1)
  const out: DasMonth[] = []
  for (let i = count - 1; i >= 0; i--) {
    const competence = addMonthsYM(last, -i)
    if (input.abertura && competence < monthOf(input.abertura)) continue
    const dueDate = dasDueDate(competence, rule)
    const state: DasMonthState = paid.has(competence) ? "pago" : dueDate < input.today ? "atrasado" : "pendente"
    out.push({ competence, dueDate, state })
  }
  return out
}

export interface CompanyFormValues {
  cnpj: string
  razaoSocial: string
  uf: string
}

export function validateCompanyForm(v: CompanyFormValues): Record<string, string> {
  const errors: Record<string, string> = {}
  if (!isValidCNPJ(v.cnpj)) errors.cnpj = "CNPJ inválido. Confira os 14 dígitos."
  if (!v.razaoSocial.trim()) errors.razaoSocial = "Informe a razão social."
  if (v.uf && !/^[A-Za-z]{2}$/.test(v.uf.trim())) errors.uf = "Use a sigla com 2 letras."
  return errors
}

export function normalizeCnaeList(text: string): string[] {
  return text
    .split(/[\n,;]+/)
    .map((s) => s.trim())
    .filter(Boolean)
}

export function companyDisplayName(c: Pick<Company, "razaoSocial" | "nomeFantasia">): string {
  return c.nomeFantasia || c.razaoSocial
}

/** Total das notas emitidas (canceladas não contam) no ano e, opcionalmente, no mês. */
export function invoiceTotals(
  invoices: Pick<FiscalInvoice, "issueDate" | "amountCents" | "status">[],
  year: number,
  month?: YearMonth,
): { year: Cents; month: Cents } {
  let y = 0
  let m = 0
  for (const i of invoices) {
    if (i.status !== "emitida" || !i.issueDate.startsWith(`${year}-`)) continue
    y += i.amountCents
    if (month && i.issueDate.startsWith(month)) m += i.amountCents
  }
  return { year: y, month: m }
}
