import { db } from "@/db/database"
import { createRecord, updateRecord } from "@/db/repo"
import type { Account } from "@/db/types"

export type AccountDraft = Omit<Account, "id" | "createdAt" | "updatedAt" | "archivedAt">

export async function saveAccount(id: string | null, draft: AccountDraft): Promise<void> {
  if (id) await updateRecord(db.accounts, id, draft)
  else await createRecord<Account>(db.accounts, draft)
}

export async function setAccountArchived(id: string, archived: boolean): Promise<void> {
  await updateRecord(db.accounts, id, { archivedAt: archived ? new Date().toISOString() : null })
}

/** Quantos lançamentos e cartões dependem da conta (para decidir entre excluir e arquivar). */
export async function accountUsage(id: string): Promise<number> {
  const [a, b, c] = await Promise.all([
    db.transactions.where("accountId").equals(id).count(),
    db.transactions.where("toAccountId").equals(id).count(),
    db.cards.filter((x) => x.paymentAccountId === id).count(),
  ])
  return a + b + c
}

export async function deleteAccount(id: string): Promise<void> {
  await db.accounts.delete(id)
}
