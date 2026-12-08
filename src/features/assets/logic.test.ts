import { describe, expect, it } from "vitest"
import type { Account, Asset, Debt } from "@/db/types"
import { computeNetWorth } from "./logic"

const base = { createdAt: "x", updatedAt: "x" }
const asset = (kind: Asset["kind"], v: number, extra: Partial<Asset> = {}): Asset => ({
  ...base, id: kind + v, entityId: "pf", kind, name: "b", valueCents: v, valuedAt: "2026-01-01", ...extra,
})
const account: Account = { ...base, id: "a", entityId: "pf", name: "c", kind: "corrente", openingBalanceCents: 5000, openingDate: "2026-01-01" }
const debt = (bal: number, extra: Partial<Debt> = {}): Debt => ({
  ...base, id: "d" + bal, entityId: "pf", kind: "emprestimo", name: "d", principalCents: bal, balanceCents: bal, balanceAt: "2026-01-01",
  installmentsTotal: 10, installmentsPaid: 0, installmentCents: 100, dueDay: 5, ...extra,
})

describe("computeNetWorth", () => {
  it("soma bens e contas e subtrai dívidas", () => {
    const r = computeNetWorth(
      [asset("imovel", 100000), asset("imovel", 20000), asset("veiculo", 30000), asset("outro", 999, { archivedAt: "x" })],
      [account], [], [], [debt(40000), debt(1000, { archivedAt: "x" })],
    )
    expect(r.assetsCents).toBe(150000)
    expect(r.accountsCents).toBe(5000)
    expect(r.debtsCents).toBe(40000)
    expect(r.netCents).toBe(115000)
    expect(r.byKind[0]).toEqual({ key: "imovel", cents: 120000 })
  })
  it("pode ficar negativo", () => {
    expect(computeNetWorth([], [], [], [], [debt(100)]).netCents).toBe(-100)
  })
})
