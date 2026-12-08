import data from "./rules.json"
import type { ObligationKind } from "@/db/types"
import type { ISODate } from "@/lib/dates"

export type RuleConfirmation = "confirmada" | "pendente_confirmacao"
export type RuleKind = Extract<ObligationKind, "das" | "dasn_simei" | "irpf">

export interface RuleSource {
  label: string
  url: string
}

export interface RuleDue {
  frequency: "monthly" | "annual"
  day: number
  /** Só anual: mês do vencimento (1-12). */
  month?: number
  /** Mensal: meses entre a competência e o vencimento. */
  monthOffset?: number
  /** Anual: anos entre a chave da regra (ano de referência/exercício) e o vencimento. */
  yearOffset?: number
}

export interface FiscalRule {
  id: string
  version: string
  title: string
  kind: RuleKind
  appliesTo: "mei" | "pf"
  description: string
  due: RuleDue
  confirmation: RuleConfirmation
  sources: RuleSource[]
  verifiedAt: ISODate
}

export interface FiscalParameter {
  id: string
  version: string
  title: string
  appliesTo: "mei" | "pf"
  description: string
  valueCents: number
  confirmation: RuleConfirmation
  sources: RuleSource[]
  verifiedAt: ISODate
}

export interface FiscalRuleSet {
  version: string
  updatedAt: ISODate
  notice: string
  rules: FiscalRule[]
  parameters: FiscalParameter[]
}

export const FISCAL_RULES = data as FiscalRuleSet

export function getRuleByKind(kind: RuleKind, set: FiscalRuleSet = FISCAL_RULES): FiscalRule | undefined {
  return set.rules.find((r) => r.kind === kind)
}

export function getParameter(id: string, set: FiscalRuleSet = FISCAL_RULES): FiscalParameter | undefined {
  return set.parameters.find((p) => p.id === id)
}

export const MEI_ANNUAL_LIMIT_ID = "mei-limite-faturamento-anual"

/** Limite anual de faturamento do MEI (centavos), vindo das regras atualizáveis. */
export function getMeiAnnualLimit(set: FiscalRuleSet = FISCAL_RULES): FiscalParameter {
  const p = getParameter(MEI_ANNUAL_LIMIT_ID, set)
  if (!p) throw new Error("Parâmetro do limite MEI ausente em rules.json")
  return p
}
