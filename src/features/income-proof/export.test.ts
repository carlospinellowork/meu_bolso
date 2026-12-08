import { describe, expect, it } from "vitest"
import { buildSummaryText, folderName, safeName, uniquePath } from "./export"
import { evaluateChecklist, summarizeIncome } from "./checklist"

describe("nomes de arquivo", () => {
  it("safeName remove acentos e símbolos", () => {
    expect(safeName("Extrato Itaú — nov/26")).toBe("extrato-itau-nov-26")
    expect(safeName("///")).toBe("arquivo")
  })
  it("folderName numera as pastas", () => {
    expect(folderName(0, "Extratos bancários")).toBe("01-extratos-bancarios")
  })
  it("uniquePath evita colisões", () => {
    const used = new Set<string>()
    expect(uniquePath("a/x.pdf", used)).toBe("a/x.pdf")
    expect(uniquePath("a/x.pdf", used)).toBe("a/x-2.pdf")
    expect(uniquePath("a/x.pdf", used)).toBe("a/x-3.pdf")
  })
})

describe("buildSummaryText", () => {
  it("inclui período, meses faltantes e avisos", () => {
    const months = ["2026-10", "2026-11"]
    const results = evaluateChecklist([], months, "2026-12-08")
    const t = buildSummaryText({ results, months, income: summarizeIncome([], months), selectedDocIds: new Set(), generatedAt: "2026-12-08" })
    expect(t).toContain("Meses faltantes: 2026-10, 2026-11")
    expect(t).toContain("NÃO é criptografado")
  })
})
