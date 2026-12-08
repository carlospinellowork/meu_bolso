// Checklist de comprovação de renda (profissional PJ/MEI) e regras puras de status.
import type { DocumentRecord, Transaction } from "@/db/types"
import { addMonthsYM, monthOf, type ISODate, type YearMonth } from "@/lib/dates"

export type Cadence = "mensal" | "anual" | "unico"
export type ItemStatus = "completo" | "parcial" | "ausente"

export interface ChecklistItem {
  id: string
  label: string
  /** Para que serve na comprovação de renda. */
  purpose: string
  /** Tipos de documento (DOC_TYPES) que satisfazem o item. */
  docTypes: string[]
  cadence: Cadence
  /** Para "unico"/"anual": se true, TODOS os tipos listados são necessários. */
  allOf?: boolean
  optional?: boolean
  note?: string
}

export const CHECKLIST: ChecklistItem[] = [
  {
    id: "extratos",
    label: "Extratos bancários",
    purpose: "Mostram a movimentação real da conta onde você recebe. É o documento mais pedido para comprovar renda de autônomo ou PJ.",
    docTypes: ["extrato_bancario"],
    cadence: "mensal",
  },
  {
    id: "notas",
    label: "Notas fiscais emitidas",
    purpose: "Comprovam o faturamento do período e a origem dos valores recebidos nos extratos.",
    docTypes: ["nota_fiscal"],
    cadence: "mensal",
  },
  {
    id: "contrato",
    label: "Contrato(s) de prestação de serviços vigente(s)",
    purpose: "Mostram que há clientes e receita recorrente, o que dá previsibilidade à renda.",
    docTypes: ["contrato_servicos"],
    cadence: "unico",
  },
  {
    id: "pro_labore",
    label: "Recibos de pró-labore",
    purpose: "Comprovam a parte da renda paga como remuneração dos sócios, quando existe.",
    docTypes: ["recibo_pro_labore"],
    cadence: "mensal",
    optional: true,
    note: "MEI normalmente não tem pró-labore formal; o item é opcional.",
  },
  {
    id: "lucros",
    label: "Comprovantes de distribuição de lucros",
    purpose: "Mostram retiradas de lucro da empresa para a pessoa física, quando houver.",
    docTypes: ["distribuicao_lucros"],
    cadence: "mensal",
    optional: true,
  },
  {
    id: "das",
    label: "Comprovantes de pagamento do DAS",
    purpose: "Mostram que o MEI está em dia com os impostos, o que reforça a regularidade da empresa.",
    docTypes: ["das"],
    cadence: "mensal",
  },
  {
    id: "dasn",
    label: "DASN-SIMEI do último ano",
    purpose: "Declaração anual do faturamento do MEI. Muitas instituições a usam como prova oficial da receita do ano.",
    docTypes: ["dasn_simei"],
    cadence: "anual",
  },
  {
    id: "irpf",
    label: "Declaração de IRPF e recibo de entrega",
    purpose: "Mostram a renda e o patrimônio declarados à Receita Federal no último exercício.",
    docTypes: ["dirpf", "recibo_dirpf"],
    cadence: "anual",
    allOf: true,
  },
  {
    id: "ccmei",
    label: "CCMEI e cartão CNPJ",
    purpose: "Provam que a empresa existe, está ativa e qual é a sua atividade.",
    docTypes: ["ccmei", "cartao_cnpj"],
    cadence: "unico",
    allOf: true,
  },
  {
    id: "decore",
    label: "DECORE",
    purpose: "Declaração Comprobatória de Percepção de Rendimentos, aceita por alguns bancos como prova de renda.",
    docTypes: ["decore"],
    cadence: "unico",
    optional: true,
    note: "É emitida por contador habilitado. O Meu Bolso NÃO emite a DECORE; aqui você só guarda a que recebeu.",
  },
]

export const PERIOD_OPTIONS = [3, 6, 12] as const
export type PeriodSize = (typeof PERIOD_OPTIONS)[number]

/** Os `n` últimos meses completos (o mês corrente, ainda aberto, fica de fora). Do mais antigo ao mais recente. */
export function periodMonths(today: ISODate, n: number): YearMonth[] {
  const last = addMonthsYM(monthOf(today), -1)
  return Array.from({ length: n }, (_, i) => addMonthsYM(last, -(n - 1 - i)))
}

/** Meses do período sem nenhum documento (`covered`). */
export function missingMonths(months: YearMonth[], covered: Iterable<YearMonth | null | undefined>): YearMonth[] {
  const have = new Set(covered)
  return months.filter((m) => !have.has(m))
}

/** Ano-calendário esperado para as declarações anuais (o ano anterior ao de hoje). */
export function expectedYear(today: ISODate): number {
  return Number(today.slice(0, 4)) - 1
}

export interface ItemResult {
  item: ChecklistItem
  status: ItemStatus
  documents: DocumentRecord[]
  missingMonths: YearMonth[]
  /** Tipos obrigatórios ainda ausentes (itens allOf). */
  missingTypes: string[]
}

export function evaluateItem(item: ChecklistItem, docs: DocumentRecord[], months: YearMonth[], today: ISODate): ItemResult {
  const relevant = docs.filter((d) => !d.archivedAt && d.docType && item.docTypes.includes(d.docType))

  if (item.cadence === "mensal") {
    const inPeriod = relevant.filter((d) => d.periodRef && months.includes(d.periodRef))
    const missing = missingMonths(months, inPeriod.map((d) => d.periodRef))
    const status: ItemStatus = missing.length === 0 ? "completo" : missing.length === months.length ? "ausente" : "parcial"
    return { item, status, documents: inPeriod, missingMonths: missing, missingTypes: [] }
  }

  // anual: aceita o ano-calendário anterior (ou o corrente, se a pessoa rotulou pelo exercício).
  const year = expectedYear(today)
  const valid =
    item.cadence === "anual" ? relevant.filter((d) => d.yearRef === year || d.yearRef === year + 1) : relevant

  const present = new Set(valid.map((d) => d.docType))
  const required = item.allOf ? item.docTypes : []
  const missingTypes = item.allOf ? required.filter((t) => !present.has(t)) : []
  const status: ItemStatus = item.allOf
    ? missingTypes.length === 0
      ? "completo"
      : missingTypes.length === required.length
        ? "ausente"
        : "parcial"
    : valid.length > 0
      ? "completo"
      : "ausente"
  return { item, status, documents: valid, missingMonths: [], missingTypes }
}

export function evaluateChecklist(docs: DocumentRecord[], months: YearMonth[], today: ISODate): ItemResult[] {
  return CHECKLIST.map((i) => evaluateItem(i, docs, months, today))
}

/** Progresso considerando só os itens obrigatórios. */
export function progress(results: ItemResult[]): { done: number; total: number } {
  const req = results.filter((r) => !r.item.optional)
  return { done: req.filter((r) => r.status === "completo").length, total: req.length }
}

// ───────────── Resumo de recebimentos ─────────────

const INCOME_CATEGORIES = new Set(["cat-faturamento", "cat-pro-labore", "cat-lucros", "cat-salario"])

export function isProofIncome(t: Transaction): boolean {
  if (t.type !== "income" || t.status !== "paid") return false
  return t.pjNature === "faturamento" || (!!t.categoryId && INCOME_CATEGORIES.has(t.categoryId))
}

export interface IncomeSummary {
  totalCents: number
  averageCents: number
  byMonth: { month: YearMonth; cents: number }[]
}

export function summarizeIncome(txs: Transaction[], months: YearMonth[]): IncomeSummary {
  const byMonth = months.map((month) => ({
    month,
    cents: txs.filter((t) => isProofIncome(t) && monthOf(t.date) === month).reduce((s, t) => s + t.amountCents, 0),
  }))
  const totalCents = byMonth.reduce((s, m) => s + m.cents, 0)
  return { totalCents, averageCents: months.length ? Math.round(totalCents / months.length) : 0, byMonth }
}
