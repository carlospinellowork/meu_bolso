"use client"

import { useLiveQuery } from "dexie-react-hooks"
import * as React from "react"
import { db } from "@/db/database"
import type { Obligation } from "@/db/types"
import { todayISO } from "@/lib/dates"
import { upcomingObligations } from "./logic"

export function useObligations(): Obligation[] {
  return useLiveQuery(() => db.obligations.toArray(), [], [] as Obligation[])
}

/**
 * Obrigações não concluídas com vencimento até hoje+`days` (inclui as atrasadas),
 * ordenadas por data.
 */
export function useUpcomingObligations(days: number): Obligation[] {
  const all = useObligations()
  return React.useMemo(() => upcomingObligations(all, todayISO(), days), [all, days])
}
