import type { Account, Asset, AssetKind, CardStatement, Debt, Transaction } from "@/db/types"
import { accountBalances } from "@/features/accounts/logic"
import type { Cents } from "@/lib/money"

export interface NetWorth {
  assetsCents: Cents
  accountsCents: Cents
  debtsCents: Cents
  netCents: Cents
  byKind: { key: AssetKind | "contas"; cents: Cents }[]
}

/** Patrimônio líquido = bens + saldos das contas − saldo devedor das dívidas. */
export function computeNetWorth(
  assets: Asset[],
  accounts: Account[],
  txs: Transaction[],
  statements: CardStatement[],
  debts: Debt[],
): NetWorth {
  const act = assets.filter((a) => !a.archivedAt)
  const kinds = new Map<AssetKind, Cents>()
  for (const a of act) kinds.set(a.kind, (kinds.get(a.kind) ?? 0) + a.valueCents)
  const assetsCents = act.reduce((s, a) => s + a.valueCents, 0)
  const accountsCents = accountBalances(accounts.filter((a) => !a.archivedAt), txs, statements).total
  const debtsCents = debts.filter((d) => !d.archivedAt).reduce((s, d) => s + d.balanceCents, 0)
  const byKind: NetWorth["byKind"] = [...kinds.entries()]
    .map(([key, cents]) => ({ key, cents }))
    .sort((a, b) => b.cents - a.cents)
  if (accountsCents !== 0) byKind.push({ key: "contas", cents: accountsCents })
  return { assetsCents, accountsCents, debtsCents, netCents: assetsCents + accountsCents - debtsCents, byKind }
}
