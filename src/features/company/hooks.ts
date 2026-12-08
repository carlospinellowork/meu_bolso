"use client"

import { useLiveQuery } from "dexie-react-hooks"
import { db } from "@/db/database"
import type { FiscalInvoice, Transaction } from "@/db/types"

/** Lançamentos desde 1º de janeiro do ano anterior (cobre o ano atual e os 12 meses do DAS). */
export function useTransactionsSince(year: number): Transaction[] {
  return useLiveQuery(
    () => db.transactions.where("date").aboveOrEqual(`${year}-01-01`).toArray(),
    [year],
    [] as Transaction[],
  )
}

export function useInvoices(companyId: string | undefined): FiscalInvoice[] {
  return useLiveQuery(
    () => (companyId ? db.fiscalInvoices.where("companyId").equals(companyId).toArray() : []),
    [companyId],
    [] as FiscalInvoice[],
  )
}
