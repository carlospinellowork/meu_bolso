import { describe, expect, it } from "vitest"
import type { DocumentRecord, Transaction } from "@/db/types"
import { CHECKLIST, evaluateItem, missingMonths, periodMonths, progress, evaluateChecklist, summarizeIncome } from "./checklist"

const doc = (p: Partial<DocumentRecord>): DocumentRecord => ({
  id: Math.random().toString(),
  createdAt: "",
  updatedAt: "",
  title: "t",
  category: "fiscal",
  tags: [],
  fileCount: 1,
  totalSize: 1,
  searchText: "",
  ...p,
})
const item = (id: string) => CHECKLIST.find((i) => i.id === id)!
const TODAY = "2026-12-08"
const months3 = ["2026-09", "2026-10", "2026-11"]

describe("periodMonths", () => {
  it("usa os últimos meses completos", () => {
    expect(periodMonths(TODAY, 3)).toEqual(months3)
    expect(periodMonths("2026-01-15", 3)).toEqual(["2025-10", "2025-11", "2025-12"])
    expect(periodMonths(TODAY, 12)).toHaveLength(12)
  })
})

describe("missingMonths", () => {
  it("lista meses sem documento", () => {
    expect(missingMonths(months3, ["2026-10", null])).toEqual(["2026-09", "2026-11"])
  })
})

describe("evaluateItem mensal", () => {
  it("ausente, parcial e completo", () => {
    const e = (m: string) => doc({ docType: "extrato_bancario", periodRef: m })
    expect(evaluateItem(item("extratos"), [], months3, TODAY).status).toBe("ausente")
    const p = evaluateItem(item("extratos"), [e("2026-10")], months3, TODAY)
    expect(p.status).toBe("parcial")
    expect(p.missingMonths).toEqual(["2026-09", "2026-11"])
    expect(evaluateItem(item("extratos"), months3.map(e), months3, TODAY).status).toBe("completo")
  })
  it("ignora documentos fora do período, de outro tipo ou arquivados", () => {
    const r = evaluateItem(
      item("extratos"),
      [
        doc({ docType: "extrato_bancario", periodRef: "2025-01" }),
        doc({ docType: "nota_fiscal", periodRef: "2026-10" }),
        doc({ docType: "extrato_bancario", periodRef: "2026-10", archivedAt: "x" }),
      ],
      months3,
      TODAY,
    )
    expect(r.status).toBe("ausente")
  })
})

describe("evaluateItem anual e único", () => {
  it("DASN exige o ano-calendário anterior", () => {
    expect(evaluateItem(item("dasn"), [doc({ docType: "dasn_simei", yearRef: 2025 })], months3, TODAY).status).toBe("completo")
    expect(evaluateItem(item("dasn"), [doc({ docType: "dasn_simei", yearRef: 2023 })], months3, TODAY).status).toBe("ausente")
  })
  it("IRPF + recibo: parcial quando falta um", () => {
    const r = evaluateItem(item("irpf"), [doc({ docType: "dirpf", yearRef: 2025 })], months3, TODAY)
    expect(r.status).toBe("parcial")
    expect(r.missingTypes).toEqual(["recibo_dirpf"])
  })
  it("CCMEI + cartão CNPJ e contrato", () => {
    expect(evaluateItem(item("ccmei"), [doc({ docType: "ccmei" }), doc({ docType: "cartao_cnpj" })], months3, TODAY).status).toBe("completo")
    expect(evaluateItem(item("contrato"), [doc({ docType: "contrato_servicos" })], months3, TODAY).status).toBe("completo")
    expect(evaluateItem(item("contrato"), [], months3, TODAY).status).toBe("ausente")
  })
})

describe("progress", () => {
  it("conta só obrigatórios", () => {
    const r = evaluateChecklist([doc({ docType: "contrato_servicos" })], months3, TODAY)
    const p = progress(r)
    expect(p.total).toBe(CHECKLIST.filter((i) => !i.optional).length)
    expect(p.done).toBe(1)
  })
})

describe("summarizeIncome", () => {
  const tx = (p: Partial<Transaction>): Transaction => ({
    id: "1", createdAt: "", updatedAt: "", entityId: "pj", type: "income", amountCents: 100_00,
    date: "2026-10-05", description: "", status: "paid", ...p,
  })
  it("soma recebimentos pagos de faturamento/categorias e calcula média", () => {
    const s = summarizeIncome(
      [
        tx({ pjNature: "faturamento", amountCents: 300_00 }),
        tx({ categoryId: "cat-pro-labore", amountCents: 100_00, date: "2026-11-01" }),
        tx({ categoryId: "cat-rendimentos", amountCents: 999_00 }),
        tx({ pjNature: "faturamento", status: "planned", amountCents: 999_00 }),
        tx({ type: "expense", pjNature: "faturamento", amountCents: 999_00 }),
      ],
      months3,
    )
    expect(s.totalCents).toBe(400_00)
    expect(s.averageCents).toBe(133_33)
  })
})
