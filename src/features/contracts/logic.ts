// Regras puras de contratos.
import type { Contract } from "@/db/types"
import { addDays, diffDays, type ISODate } from "@/lib/dates"
import type { Cents } from "@/lib/money"

export type ContractStatus = "vigente" | "vencendo" | "encerrado"

/** Dias antes do fim em que o contrato passa a "vencendo". */
export const EXPIRING_DAYS = 60

export const CONTRACT_STATUS_LABEL: Record<ContractStatus, string> = {
  vigente: "Vigente",
  vencendo: "Vencendo",
  encerrado: "Encerrado",
}

export function contractStatus(c: Pick<Contract, "endDate">, today: ISODate): ContractStatus {
  if (!c.endDate) return "vigente"
  if (c.endDate < today) return "encerrado"
  return diffDays(today, c.endDate) <= EXPIRING_DAYS ? "vencendo" : "vigente"
}

/** Último dia para avisar o encerramento (fim menos aviso prévio), se houver. */
export function noticeDeadline(c: Pick<Contract, "endDate" | "noticeDays">): ISODate | null {
  if (!c.endDate || !c.noticeDays) return null
  return addDays(c.endDate, -c.noticeDays)
}

export const PERIODICITY_LABEL = { mensal: "mensal", anual: "anual", unico: "valor único" } as const

/** Valor total estimado por ano (para comparar contratos mensais e anuais). */
export function yearlyValue(c: Pick<Contract, "valueCents" | "periodicity">): Cents | null {
  if (!c.valueCents) return null
  if (c.periodicity === "mensal") return c.valueCents * 12
  return c.valueCents
}
