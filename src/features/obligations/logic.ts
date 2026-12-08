// Regras puras da agenda (agrupamento, procedência) — sem acesso a banco.
import type { Obligation } from "@/db/types"
import { addDays, diffDays, type ISODate } from "@/lib/dates"

export type AgendaGroupId = "atrasadas" | "7dias" | "30dias" | "depois" | "concluidas"

export interface AgendaGroup {
  id: AgendaGroupId
  label: string
  items: Obligation[]
}

export const AGENDA_GROUP_LABEL: Record<AgendaGroupId, string> = {
  atrasadas: "Atrasadas",
  "7dias": "Próximos 7 dias",
  "30dias": "Próximos 30 dias",
  depois: "Depois",
  concluidas: "Concluídas recentes",
}

/** Quantos dias uma obrigação concluída continua aparecendo em "Concluídas recentes". */
export const RECENT_DONE_DAYS = 45

export function daysUntilDue(o: Pick<Obligation, "dueDate">, today: ISODate): number {
  return diffDays(today, o.dueDate)
}

export const byDueDate = (a: Obligation, b: Obligation) =>
  a.dueDate.localeCompare(b.dueDate) || a.title.localeCompare(b.title, "pt-BR")

export function groupObligations(list: Obligation[], today: ISODate): AgendaGroup[] {
  const groups: Record<AgendaGroupId, Obligation[]> = { atrasadas: [], "7dias": [], "30dias": [], depois: [], concluidas: [] }
  const recentLimit = addDays(today, -RECENT_DONE_DAYS)
  for (const o of list) {
    if (o.archivedAt) continue
    if (o.doneAt) {
      if (o.doneAt >= recentLimit) groups.concluidas.push(o)
      continue
    }
    const d = daysUntilDue(o, today)
    if (d < 0) groups.atrasadas.push(o)
    else if (d <= 7) groups["7dias"].push(o)
    else if (d <= 30) groups["30dias"].push(o)
    else groups.depois.push(o)
  }
  groups.concluidas.sort((a, b) => (b.doneAt ?? "").localeCompare(a.doneAt ?? ""))
  for (const id of ["atrasadas", "7dias", "30dias", "depois"] as const) groups[id].sort(byDueDate)
  return (Object.keys(groups) as AgendaGroupId[]).map((id) => ({ id, label: AGENDA_GROUP_LABEL[id], items: groups[id] }))
}

/** Pendentes com vencimento até hoje+days (inclui atrasadas), em ordem de data. */
export function upcomingObligations(list: Obligation[], today: ISODate, days: number): Obligation[] {
  const limit = addDays(today, days)
  return list.filter((o) => !o.archivedAt && !o.doneAt && o.dueDate <= limit).sort(byDueDate)
}

export type Provenance = "confirmada" | "confirmar" | "manual" | "cadastro"

/** Procedência do prazo: quem garante a data. */
export function provenanceOf(o: Pick<Obligation, "origin" | "confirmation">): Provenance {
  if (o.origin === "manual") return "manual"
  if (o.origin === "derivada") return "cadastro"
  return o.confirmation === "confirmada" ? "confirmada" : "confirmar"
}

export const PROVENANCE_LABEL: Record<Provenance, string> = {
  confirmada: "Confirmada",
  confirmar: "Confirmar prazo",
  manual: "Manual",
  cadastro: "Do cadastro",
}

/** Competência (YYYY-MM) de uma obrigação "das:YYYY-MM". */
export function dasCompetence(o: Pick<Obligation, "ruleKey">): string | null {
  const m = /^das:(\d{4}-\d{2})$/.exec(o.ruleKey ?? "")
  return m ? m[1] : null
}
