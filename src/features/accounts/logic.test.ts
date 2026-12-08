import { describe, expect, it } from "vitest"
import type { Account, Transaction } from "@/db/types"
import { accountBalances, recentForAccount, signedForAccount } from "./logic"

const base = { createdAt: "2026-01-01T00:00:00Z", updatedAt: "2026-01-01T00:00:00Z" }
const acc = (id: string, open: number): Account => ({
  ...base, id, entityId: "pf", name: id, kind: "corrente", openingBalanceCents: open, openingDate: "2026-01-01",
})
let n = 0
const tx = (p: Partial<Transaction>): Transaction => ({
  ...base, id: `t${n++}`, entityId: "pf", type: "expense", amountCents: 1000, date: "2026-02-01",
  description: "x", status: "paid", ...p,
})

describe("accounts logic", () => {
  it("calcula saldos e total com transferência", () => {
    const a = acc("a", 10000)
    const b = acc("b", 0)
    const txs = [tx({ type: "transfer", accountId: "a", toAccountId: "b", amountCents: 3000 }), tx({ type: "income", accountId: "b", amountCents: 500 })]
    const r = accountBalances([a, b], txs, [])
    expect(r.byId.get("a")).toBe(7000)
    expect(r.byId.get("b")).toBe(3500)
    expect(r.total).toBe(10500)
  })
  it("lista os mais recentes, inclusive destino de transferência", () => {
    const txs = [
      tx({ accountId: "a", date: "2026-02-01" }),
      tx({ type: "transfer", accountId: "b", toAccountId: "a", date: "2026-03-01" }),
      tx({ accountId: "c", date: "2026-04-01" }),
    ]
    const r = recentForAccount(txs, "a", 5)
    expect(r.map((t) => t.date)).toEqual(["2026-03-01", "2026-02-01"])
  })
  it("sinal por conta", () => {
    const t = tx({ type: "transfer", accountId: "a", toAccountId: "b", amountCents: 100 })
    expect(signedForAccount(t, "a")).toBe(-100)
    expect(signedForAccount(t, "b")).toBe(100)
  })
})
