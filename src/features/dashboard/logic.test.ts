import { describe, expect, it } from "vitest"
import type { Transaction } from "@/db/types"
import { lastMonthsSeries, summarize } from "./logic"

const tx = (p: Partial<Transaction>): Transaction => ({
  id: Math.random().toString(),
  createdAt: "",
  updatedAt: "",
  entityId: "pf",
  type: "expense",
  amountCents: 0,
  date: "2026-12-01",
  description: "",
  status: "paid",
  ...p,
})

describe("painel", () => {
  const txs = [
    tx({ type: "income", amountCents: 1_000_000, categoryId: "cat-salario", date: "2026-12-05" }),
    tx({ amountCents: 300_000, date: "2026-12-10" }),
    tx({ amountCents: 200_000, date: "2027-01-03" }),
  ]
  it("calcula saldo projetado, saldo livre e gasto diário seguro", () => {
    const s = summarize(txs, "2026-12", 100_000, ["cat-salario"], "2026-12-08")
    expect(s.monthBalance).toBe(700_000)
    expect(s.nextMonthExpense).toBe(200_000)
    expect(s.projected).toBe(500_000)
    expect(s.free).toBe(400_000)
    expect(s.allocatedPct).toBe(20)
    expect(s.nextPayday).toBe("2027-01-05")
    expect(s.daysToPayday).toBe(28)
    expect(s.safeDaily).toBe(Math.floor(400_000 / 28))
  })
  it("gasto seguro é zero sem saldo livre", () => {
    const s = summarize(txs, "2026-12", 600_000, ["cat-salario"], "2026-12-08")
    expect(s.safeDaily).toBe(0)
  })
  it("série dos últimos meses", () => {
    const series = lastMonthsSeries(txs, "2027-01", 2)
    expect(series).toEqual([
      { month: "2026-12", income: 1_000_000, expense: 300_000 },
      { month: "2027-01", income: 0, expense: 200_000 },
    ])
  })
})
