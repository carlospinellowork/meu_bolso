// Motor puro de obrigações: decide o que criar/atualizar/remover. Não acessa o banco.
import {
  PF_ENTITY_ID,
  type Company,
  type Contract,
  type DocumentRecord,
  type Obligation,
} from "@/db/types"
import {
  addDays,
  addMonthsYM,
  daysInMonth,
  formatDateBR,
  makeDate,
  monthOf,
  type ISODate,
  type YearMonth,
} from "@/lib/dates"
import { FISCAL_RULES, getRuleByKind, type FiscalRule, type FiscalRuleSet } from "./index"

export type ObligationDraft = Omit<Obligation, "id" | "createdAt" | "updatedAt">

export interface ObligationPlan {
  create: ObligationDraft[]
  update: { id: string; patch: Partial<Obligation> }[]
  remove: string[]
}

export interface PlanInput {
  today: ISODate
  company: Pick<Company, "entityId" | "regime" | "situacao" | "abertura" | "dasMonthlyCents"> | null
  existing: Obligation[]
  contracts: Pick<Contract, "id" | "entityId" | "title" | "counterparty" | "endDate" | "noticeDays" | "valueCents" | "archivedAt">[]
  documents: Pick<DocumentRecord, "id" | "entityId" | "title" | "expiryDate" | "archivedAt">[]
  rules?: FiscalRuleSet
}

/** Dias de antecedência do aviso de vencimento de documentos. */
export const DOCUMENT_EXPIRY_LEAD_DAYS = 30
export const DAS_PAST_MONTHS = 3
export const DAS_FUTURE_MONTHS = 2

export function dasRuleKey(competence: YearMonth): string {
  return `das:${competence}`
}
export function dasnRuleKey(refYear: number): string {
  return `dasn:${refYear}`
}
export function irpfRuleKey(exerciseYear: number): string {
  return `irpf:${exerciseYear}`
}

/** Vencimento do DAS de uma competência (dia fixo, sem ajuste de dia útil). */
export function dasDueDate(competence: YearMonth, rule: FiscalRule): ISODate {
  const due = addMonthsYM(competence, rule.due.monthOffset ?? 1)
  const [y, m] = due.split("-").map(Number)
  return makeDate(y, m, Math.min(rule.due.day, daysInMonth(y, m)))
}

/** Vencimento anual a partir do ano-chave (referência da DASN, exercício do IRPF). */
export function annualDueDate(keyYear: number, rule: FiscalRule): ISODate {
  const y = keyYear + (rule.due.yearOffset ?? 0)
  const m = rule.due.month ?? 1
  return makeDate(y, m, Math.min(rule.due.day, daysInMonth(y, m)))
}

function ruleFields(rule: FiscalRule) {
  return {
    origin: "regra" as const,
    confirmation: rule.confirmation,
    ruleId: rule.id,
    ruleVersion: rule.version,
    sourceUrl: rule.sources[0]?.url ?? null,
  }
}

function competenceLabel(ym: YearMonth): string {
  const [y, m] = ym.split("-")
  return `${m}/${y}`
}

function wantedRuleObligations(input: PlanInput): ObligationDraft[] {
  const { today, company } = input
  const set = input.rules ?? FISCAL_RULES
  const out: ObligationDraft[] = []
  const year = Number(today.slice(0, 4))
  const isMei = !!company && company.regime === "mei" && company.situacao !== "baixada"

  if (isMei && company) {
    const das = getRuleByKind("das", set)
    if (das) {
      const nowYM = monthOf(today)
      // Janela pelo mês de vencimento: de 3 meses atrás a 2 à frente.
      for (let i = -DAS_PAST_MONTHS; i <= DAS_FUTURE_MONTHS; i++) {
        const dueYM = addMonthsYM(nowYM, i)
        const competence = addMonthsYM(dueYM, -(das.due.monthOffset ?? 1))
        if (company.abertura && competence < monthOf(company.abertura)) continue
        out.push({
          title: `DAS-MEI — competência ${competenceLabel(competence)}`,
          kind: "das",
          dueDate: dasDueDate(competence, das),
          entityId: company.entityId,
          ruleKey: dasRuleKey(competence),
          amountCents: company.dasMonthlyCents ?? null,
          ...ruleFields(das),
        })
      }
    }
    const dasn = getRuleByKind("dasn_simei", set)
    if (dasn) {
      for (const ref of [year - 1, year]) {
        const due = annualDueDate(ref, dasn)
        if (due < today) continue
        if (company.abertura && ref < Number(company.abertura.slice(0, 4))) continue
        out.push({
          title: `DASN-SIMEI ${ref} (declaração anual do MEI)`,
          kind: "dasn_simei",
          dueDate: due,
          entityId: company.entityId,
          ruleKey: dasnRuleKey(ref),
          ...ruleFields(dasn),
        })
      }
    }
  }

  const irpf = getRuleByKind("irpf", set)
  if (irpf) {
    for (const ex of [year, year + 1]) {
      const due = annualDueDate(ex, irpf)
      if (due < today) continue
      out.push({
        title: `Declaração do IRPF ${ex} (ano-calendário ${ex - 1})`,
        kind: "irpf",
        dueDate: due,
        entityId: PF_ENTITY_ID,
        ruleKey: irpfRuleKey(ex),
        ...ruleFields(irpf),
      })
    }
  }
  return out
}

interface DerivedWanted {
  sourceTable: string
  sourceId: string
  draft: ObligationDraft
}

function wantedDerived(input: PlanInput): DerivedWanted[] {
  const out: DerivedWanted[] = []
  for (const c of input.contracts) {
    if (c.archivedAt || !c.endDate) continue
    const notice = c.noticeDays && c.noticeDays > 0 ? c.noticeDays : 0
    const dueDate = notice ? addDays(c.endDate, -notice) : c.endDate
    out.push({
      sourceTable: "contracts",
      sourceId: c.id,
      draft: {
        title: notice
          ? `Avisar encerramento do contrato: ${c.title}`
          : `Fim do contrato: ${c.title}`,
        kind: "contrato",
        dueDate,
        entityId: c.entityId,
        origin: "derivada",
        confirmation: "confirmada",
        sourceTable: "contracts",
        sourceId: c.id,
        amountCents: c.valueCents ?? null,
        notes: notice
          ? `Encerra em ${formatDateBR(c.endDate)}; aviso prévio de ${notice} dias.`
          : `Encerra em ${formatDateBR(c.endDate)}.`,
      },
    })
  }
  for (const d of input.documents) {
    if (d.archivedAt || !d.expiryDate) continue
    out.push({
      sourceTable: "documents",
      sourceId: d.id,
      draft: {
        title: `Documento vence: ${d.title}`,
        kind: "documento",
        dueDate: addDays(d.expiryDate, -DOCUMENT_EXPIRY_LEAD_DAYS),
        entityId: d.entityId ?? null,
        origin: "derivada",
        confirmation: "confirmada",
        sourceTable: "documents",
        sourceId: d.id,
        notes: `Validade em ${formatDateBR(d.expiryDate)}.`,
      },
    })
  }
  return out
}

/** Obrigação gerada por regra que ninguém editou nem concluiu (pode ser atualizada). */
function isUntouched(o: Obligation): boolean {
  return !o.doneAt && o.updatedAt === o.createdAt
}

export function planObligations(input: PlanInput): ObligationPlan {
  const plan: ObligationPlan = { create: [], update: [], remove: [] }

  // 1) Regras fiscais
  const byRuleKey = new Map<string, Obligation>()
  for (const o of input.existing) if (o.ruleKey) byRuleKey.set(o.ruleKey, o)
  for (const want of wantedRuleObligations(input)) {
    const found = byRuleKey.get(want.ruleKey as string)
    if (!found) {
      plan.create.push(want)
      continue
    }
    // Já existe: nunca mexe em concluída ou editada; só refresca se a regra mudou de versão.
    if (found.origin === "regra" && isUntouched(found) && found.ruleVersion !== want.ruleVersion) {
      plan.update.push({
        id: found.id,
        patch: {
          title: want.title,
          dueDate: want.dueDate,
          confirmation: want.confirmation,
          ruleVersion: want.ruleVersion,
          sourceUrl: want.sourceUrl,
          // preserva o carimbo para continuar "intocada"
          updatedAt: found.updatedAt,
        },
      })
    }
  }

  // 2) Derivadas (contratos e documentos)
  const bySource = new Map<string, Obligation>()
  for (const o of input.existing) {
    if (o.origin === "derivada" && o.sourceTable && o.sourceId) bySource.set(`${o.sourceTable}:${o.sourceId}`, o)
  }
  const seen = new Set<string>()
  for (const w of wantedDerived(input)) {
    const key = `${w.sourceTable}:${w.sourceId}`
    seen.add(key)
    const found = bySource.get(key)
    if (!found) {
      // Não cria alerta para algo que já venceu há muito tempo.
      if (w.draft.dueDate < addDays(input.today, -DOCUMENT_EXPIRY_LEAD_DAYS)) continue
      plan.create.push(w.draft)
      continue
    }
    if (found.doneAt) continue
    const patch: Partial<Obligation> = {}
    if (found.dueDate !== w.draft.dueDate) patch.dueDate = w.draft.dueDate
    if (found.title !== w.draft.title) patch.title = w.draft.title
    if ((found.amountCents ?? null) !== (w.draft.amountCents ?? null)) patch.amountCents = w.draft.amountCents ?? null
    if ((found.notes ?? "") !== (w.draft.notes ?? "")) patch.notes = w.draft.notes
    if (Object.keys(patch).length) plan.update.push({ id: found.id, patch })
  }
  for (const [key, o] of bySource) {
    if (!seen.has(key) && !o.doneAt) plan.remove.push(o.id)
  }
  return plan
}
