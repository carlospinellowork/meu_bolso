import { describe, expect, it } from "vitest"
import { parseMoneyInput, splitCents, toCents, formatMoney } from "./money"
import { addMonths, addMonthsYM, diffDays, monthRange } from "./dates"
import { isValidCNPJ } from "./utils"

describe("money", () => {
  it("converte reais em centavos sem erro de ponto flutuante", () => {
    expect(toCents(0.1 + 0.2)).toBe(30)
    expect(toCents(19.99)).toBe(1999)
  })
  it("interpreta entradas no formato brasileiro", () => {
    expect(parseMoneyInput("1.234,56")).toBe(123456)
    expect(parseMoneyInput("1234,5")).toBe(123450)
    expect(parseMoneyInput("1234.56")).toBe(123456)
    expect(parseMoneyInput("1.234")).toBe(123400)
    expect(parseMoneyInput("R$ 10")).toBe(1000)
    expect(parseMoneyInput("abc")).toBeNull()
    expect(parseMoneyInput("")).toBeNull()
  })
  it("divide parcelas sem perder centavos", () => {
    const parts = splitCents(10000, 3)
    expect(parts).toEqual([3334, 3333, 3333])
    expect(parts.reduce((a, b) => a + b)).toBe(10000)
  })
  it("formata em reais", () => {
    expect(formatMoney(123456).replace(/\s/g, " ")).toBe("R$ 1.234,56")
  })
})

describe("dates", () => {
  it("soma meses sem transbordar o dia", () => {
    expect(addMonths("2026-01-31", 1)).toBe("2026-02-28")
    expect(addMonths("2028-01-31", 1)).toBe("2028-02-29")
    expect(addMonths("2026-01-31", 2)).toBe("2026-03-31")
    expect(addMonths("2026-11-15", 3)).toBe("2027-02-15")
  })
  it("soma meses em YYYY-MM", () => {
    expect(addMonthsYM("2026-12", 1)).toBe("2027-01")
    expect(addMonthsYM("2026-01", -1)).toBe("2025-12")
  })
  it("calcula intervalo do mês e diferença de dias", () => {
    expect(monthRange("2026-02")).toEqual({ start: "2026-02-01", end: "2026-02-28" })
    expect(diffDays("2026-12-08", "2026-12-20")).toBe(12)
  })
})

describe("cnpj", () => {
  it("valida dígitos verificadores", () => {
    expect(isValidCNPJ("11.222.333/0001-81")).toBe(true)
    expect(isValidCNPJ("11.222.333/0001-82")).toBe(false)
    expect(isValidCNPJ("00000000000000")).toBe(false)
  })
})
