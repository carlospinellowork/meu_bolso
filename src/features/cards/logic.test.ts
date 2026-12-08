import { describe, expect, it } from "vitest"
import type { CardStatement, Transaction } from "@/db/types"
import { currentStatementMonth, statementPurchases, statementState, usedLimit } from "./logic"

const base = { createdAt: "x", updatedAt: "x" }
let n = 0
const tx = (p: Partial<Transaction>): Transaction => ({
  ...base, id: `t${n++}`, entityId: "pf", type: "expense", amountCents: 1000, date: "2026-02-01",
  description: "x", status: "paid", cardId: "c", statementMonth: "2026-03", ...p,
})
const stmt = (month: string, paidAt: string | null): CardStatement => ({ ...base, id: month, cardId: "c", month, paidAt })

describe("cards logic", () => {
  it("limite usado ignora faturas pagas e conta estornos", () => {
    const txs = [tx({}), tx({ amountCents: 500, type: "income" }), tx({ statementMonth: "2026-04", amountCents: 2000 }), tx({ statementMonth: "2026-02", amountCents: 9000 })]
    expect(usedLimit(txs, "c", [stmt("2026-02", "2026-02-10")])).toBe(500 + 2000)
  })
  it("estado da fatura", () => {
    expect(statementState({ dueDay: 10 }, "2026-03", undefined, 1000, "2026-03-11")).toBe("overdue")
    expect(statementState({ dueDay: 10 }, "2026-03", undefined, 1000, "2026-03-09")).toBe("open")
    expect(statementState({ dueDay: 10 }, "2026-03", stmt("2026-03", "2026-03-05"), 1000, "2026-03-11")).toBe("paid")
    expect(statementState({ dueDay: 10 }, "2026-03", undefined, 0, "2026-03-11")).toBe("open")
  })
  it("compras da fatura e mês atual", () => {
    expect(statementPurchases([tx({}), tx({ statementMonth: "2026-04" })], "c", "2026-03")).toHaveLength(1)
    expect(currentStatementMonth({ closingDay: 5, dueDay: 12 }, "2026-12-08")).toBe("2027-01")
  })
})
