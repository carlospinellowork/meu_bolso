import { describe, expect, it } from "vitest"
import { contractStatus, noticeDeadline, yearlyValue } from "./logic"

describe("contratos", () => {
  const today = "2026-12-08"
  it("status vigente, vencendo (<= 60 dias) e encerrado", () => {
    expect(contractStatus({ endDate: null }, today)).toBe("vigente")
    expect(contractStatus({ endDate: "2027-06-01" }, today)).toBe("vigente")
    expect(contractStatus({ endDate: "2027-02-06" }, today)).toBe("vencendo") // 60 dias
    expect(contractStatus({ endDate: "2027-02-07" }, today)).toBe("vigente") // 61 dias
    expect(contractStatus({ endDate: "2026-12-08" }, today)).toBe("vencendo")
    expect(contractStatus({ endDate: "2026-12-07" }, today)).toBe("encerrado")
  })
  it("prazo do aviso prévio", () => {
    expect(noticeDeadline({ endDate: "2027-03-31", noticeDays: 30 })).toBe("2027-03-01")
    expect(noticeDeadline({ endDate: "2027-03-31", noticeDays: null })).toBeNull()
  })
  it("valor anual", () => {
    expect(yearlyValue({ valueCents: 1000, periodicity: "mensal" })).toBe(12000)
    expect(yearlyValue({ valueCents: 1000, periodicity: "unico" })).toBe(1000)
  })
})
