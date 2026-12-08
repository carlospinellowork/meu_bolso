import { describe, expect, it } from "vitest"
import type { Account, Recurrence, Transaction } from "@/db/types"
import {
  accountBalance,
  buildInstallments,
  monthTotals,
  nextPaydayDate,
  pendingRecurrenceMonths,
  statementMonthFor,
} from "./logic"

const base = { createdAt: "", updatedAt: "" }
const tx = (p: Partial<Transaction>): Transaction => ({
  ...base,
  id: Math.random().toString(),
  entityId: "pf",
  type: "expense",
  amountCents: 1000,
  date: "2026-12-05",
  description: "x",
  status: "paid",
  ...p,
})

describe("cartão", () => {
  const card = { closingDay: 3, dueDay: 10 }
  it("compra antes do fechamento vence no mesmo mês", () => {
    expect(statementMonthFor("2026-12-02", card)).toBe("2026-12")
  })
  it("compra após o fechamento vai para a fatura seguinte", () => {
    expect(statementMonthFor("2026-12-05", card)).toBe("2027-01")
  })
  it("vencimento antes do fechamento empurra para o mês seguinte", () => {
    expect(statementMonthFor("2026-12-10", { closingDay: 25, dueDay: 5 })).toBe("2027-01")
    expect(statementMonthFor("2026-12-28", { closingDay: 25, dueDay: 5 })).toBe("2027-02")
  })
})

describe("parcelas", () => {
  it("divide valor e mantém dia, sem transbordar", () => {
    const p = buildInstallments({ totalCents: 100000, count: 3, firstDate: "2026-01-31", description: "TV" })
    expect(p.map((x) => x.date)).toEqual(["2026-01-31", "2026-02-28", "2026-03-31"])
    expect(p.map((x) => x.amountCents)).toEqual([33334, 33333, 33333])
    expect(p[1].description).toBe("TV (2/3)")
  })
})

describe("recorrência", () => {
  const rec: Recurrence = {
    ...base,
    id: "r",
    entityId: "pf",
    type: "expense",
    description: "Aluguel",
    amountCents: 100,
    dayOfMonth: 10,
    startMonth: "2026-10",
    active: true,
  }
  it("gera do início até o horizonte", () => {
    expect(pendingRecurrenceMonths(rec, "2027-01")).toEqual(["2026-10", "2026-11", "2026-12", "2027-01"])
  })
  it("continua de onde parou e respeita o fim", () => {
    expect(pendingRecurrenceMonths({ ...rec, lastGeneratedMonth: "2026-11", endMonth: "2026-12" }, "2027-03")).toEqual([
      "2026-12",
    ])
  })
  it("não gera nada se inativa", () => {
    expect(pendingRecurrenceMonths({ ...rec, active: false }, "2027-03")).toEqual([])
  })
})

describe("totais e saldos", () => {
  const txs = [
    tx({ type: "income", amountCents: 500000, accountId: "a" }),
    tx({ amountCents: 120000, accountId: "a" }),
    tx({ amountCents: 30000, cardId: "c" }),
    tx({ type: "transfer", amountCents: 50000, accountId: "a", toAccountId: "b" }),
    tx({ amountCents: 99999, accountId: "a", status: "planned" }),
    tx({ amountCents: 777, date: "2026-11-30", accountId: "a" }),
  ]
  it("soma receitas e despesas do mês sem transferências", () => {
    expect(monthTotals(txs, "2026-12")).toEqual({ income: 500000, expense: 120000 + 30000 + 99999, balance: 500000 - 249999 })
  })
  it("saldo da conta considera só pagos, sem cartão, com transferências", () => {
    const acc: Account = { ...base, id: "a", entityId: "pf", name: "A", kind: "corrente", openingBalanceCents: 10000, openingDate: "2026-12-01" }
    expect(accountBalance(acc, txs)).toBe(10000 + 500000 - 120000 - 50000)
    expect(accountBalance({ ...acc, id: "b" }, txs)).toBe(10000 + 50000)
  })
  it("próximo salário usa o dia do último salário", () => {
    const s = [tx({ type: "income", categoryId: "cat-salario", date: "2026-11-05" })]
    expect(nextPaydayDate(s, ["cat-salario"], "2026-12-08")).toBe("2027-01-05")
    expect(nextPaydayDate(s, ["cat-salario"], "2026-12-01")).toBe("2026-12-05")
    expect(nextPaydayDate([], ["cat-salario"], "2026-12-08")).toBe("2026-12-30")
  })
})
