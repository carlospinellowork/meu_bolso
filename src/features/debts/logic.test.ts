import { describe, expect, it } from "vitest"
import { applyInstallmentPayment, lastInstallmentMonth, nextDueDate, payoffMonth, remainingInstallments } from "./logic"

describe("debts logic", () => {
  it("previsão de quitação", () => {
    expect(payoffMonth({ installmentsTotal: 12, installmentsPaid: 2 }, "2026-12-08")).toBe("2027-10")
    expect(payoffMonth({ installmentsTotal: 12, installmentsPaid: 12 }, "2026-12-08")).toBeNull()
    expect(remainingInstallments({ installmentsTotal: 3, installmentsPaid: 5 })).toBe(0)
  })
  it("próximo vencimento e última parcela", () => {
    expect(nextDueDate(5, "2026-12-08")).toBe("2027-01-05")
    expect(nextDueDate(15, "2026-12-08")).toBe("2026-12-15")
    expect(nextDueDate(31, "2026-02-10")).toBe("2026-02-28")
    expect(lastInstallmentMonth({ installmentsTotal: 3, installmentsPaid: 0, dueDay: 15 }, "2026-12-08")).toBe("2027-02")
  })
  it("registrar parcela paga", () => {
    expect(applyInstallmentPayment({ installmentsTotal: 10, installmentsPaid: 3, balanceCents: 50000 }, 4000)).toEqual({ installmentsPaid: 4, balanceCents: 46000 })
    expect(applyInstallmentPayment({ installmentsTotal: 10, installmentsPaid: 9, balanceCents: 3000 }, 4000)).toEqual({ installmentsPaid: 10, balanceCents: 0 })
    expect(applyInstallmentPayment({ installmentsTotal: 10, installmentsPaid: 3, balanceCents: 1000 }, 4000).balanceCents).toBe(0)
  })
})
