import type { Account, CardStatement, Transaction } from "@/db/types"
import { accountBalance } from "@/features/transactions/logic"
import type { Cents } from "@/lib/money"

/** Saldo de cada conta e o total. */
export function accountBalances(accounts: Account[], txs: Transaction[], statements: CardStatement[]) {
  const byId = new Map<string, Cents>()
  let total = 0
  for (const a of accounts) {
    const b = accountBalance(a, txs, statements)
    byId.set(a.id, b)
    total += b
  }
  return { byId, total }
}

/** Lançamentos mais recentes de uma conta (origem ou destino), incluindo transferências. */
export function recentForAccount(txs: Transaction[], accountId: string, limit = 5): Transaction[] {
  return txs
    .filter((t) => !t.archivedAt && !t.cardId && (t.accountId === accountId || t.toAccountId === accountId))
    .sort((a, b) => (a.date === b.date ? (a.createdAt < b.createdAt ? 1 : -1) : a.date < b.date ? 1 : -1))
    .slice(0, limit)
}

/** Efeito do lançamento no saldo da conta (positivo entra, negativo sai). */
export function signedForAccount(t: Transaction, accountId: string): Cents {
  if (t.type === "income") return t.amountCents
  if (t.type === "expense") return -t.amountCents
  return t.toAccountId === accountId ? t.amountCents : -t.amountCents
}
