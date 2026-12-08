import { describe, expect, it } from "vitest"
import type { Transaction } from "@/db/types"
import {
  dasMonthGrid,
  dasPaymentCompetence,
  limitStatus,
  meiLimitForYear,
  pjYearSummary,
  revenueByMonth,
  sumYearRevenue,
  validateCompanyForm,
} from "./logic"

const LIMIT = 8100000
const tx = (over: Partial<Transaction>): Transaction => ({
  id: Math.random().toString(),
  entityId: "pj",
  type: "income",
  amountCents: 100000,
  date: "2026-03-10",
  description: "x",
  status: "paid",
  createdAt: "",
  updatedAt: "",
  ...over,
})

describe("limite do MEI", () => {
  it("ano cheio usa o limite integral", () => {
    expect(meiLimitForYear(2026, "2020-05-10", LIMIT)).toEqual({ limitCents: LIMIT, months: 12, proportional: false })
  })
  it("empresa aberta no ano usa limite proporcional (mês de abertura conta inteiro)", () => {
    const l = meiLimitForYear(2026, "2026-07-15", LIMIT)
    expect(l.months).toBe(6)
    expect(l.limitCents).toBe(4050000)
    expect(l.proportional).toBe(true)
    expect(meiLimitForYear(2026, "2026-01-02", LIMIT).proportional).toBe(false)
  })
  it("alerta acima de 80% e excedido acima de 100%", () => {
    expect(limitStatus(4000000, LIMIT).level).toBe("ok")
    expect(limitStatus(6480000, LIMIT).level).toBe("alerta")
    expect(limitStatus(8200000, LIMIT).level).toBe("excedido")
    expect(limitStatus(4050000, 4050000).remainingCents).toBe(0)
  })
})

describe("faturamento", () => {
  const txs = [
    tx({}),
    tx({ date: "2026-03-20", amountCents: 50000 }),
    tx({ entityId: "pf", pjNature: "faturamento", date: "2026-05-01", amountCents: 20000 }),
    tx({ entityId: "pf", amountCents: 999999 }), // entrada pessoal: fora
    tx({ status: "planned", amountCents: 777777 }), // prevista: fora
    tx({ date: "2025-12-31", amountCents: 555555 }), // outro ano
  ]
  it("soma entradas da PJ pagas no ano", () => {
    expect(sumYearRevenue(txs, "pj", 2026)).toBe(170000)
  })
  it("agrupa por mês", () => {
    const m = revenueByMonth(txs, "pj", 2026)
    expect(m).toHaveLength(12)
    expect(m[2]).toBe(150000)
    expect(m[4]).toBe(20000)
  })
})

describe("resumo da PJ", () => {
  it("separa pró-labore, lucros, impostos e despesas", () => {
    const s = pjYearSummary(
      [
        tx({}),
        tx({ type: "expense", pjNature: "pro_labore", amountCents: 30000 }),
        tx({ type: "expense", pjNature: "distribuicao_lucros", amountCents: 40000 }),
        tx({ type: "expense", pjNature: "imposto", amountCents: 7000 }),
        tx({ type: "expense", pjNature: "despesa_operacional", amountCents: 5000 }),
        tx({ type: "expense", amountCents: 1000 }),
        tx({ type: "expense", entityId: "pf", amountCents: 9999 }),
      ],
      "pj",
      2026,
    )
    expect(s).toEqual({ revenue: 100000, proLabore: 30000, lucros: 40000, taxes: 7000, expenses: 6000 })
  })
})

describe("grade do DAS", () => {
  const today = "2026-12-08"
  it("marca pago (obrigação ou despesa), pendente e atrasado", () => {
    const grid = dasMonthGrid({
      today,
      obligations: [{ ruleKey: "das:2026-10", doneAt: "2026-11-18" }],
      transactions: [
        { categoryId: "cat-das", status: "paid", date: "2026-10-19", description: "DAS" }, // competência 2026-09
      ],
    })
    expect(grid).toHaveLength(12)
    expect(grid[0].competence).toBe("2025-12")
    expect(grid.at(-1)!.competence).toBe("2026-11")
    const st = Object.fromEntries(grid.map((g) => [g.competence, g.state]))
    expect(st["2026-10"]).toBe("pago")
    expect(st["2026-09"]).toBe("pago")
    expect(st["2026-08"]).toBe("atrasado")
    expect(st["2026-11"]).toBe("pendente") // vence 20/12
  })
  it("ignora competências anteriores à abertura", () => {
    const grid = dasMonthGrid({ today, obligations: [], transactions: [], abertura: "2026-09-01" })
    expect(grid.map((g) => g.competence)).toEqual(["2026-09", "2026-10", "2026-11"])
  })
  it("competência do pagamento prefere o texto MM/AAAA", () => {
    expect(dasPaymentCompetence({ date: "2026-12-05", description: "DAS-MEI 11/2026" })).toBe("2026-11")
    expect(dasPaymentCompetence({ date: "2026-12-05", description: "DAS" })).toBe("2026-11")
  })
})

describe("cadastro", () => {
  it("valida CNPJ, razão social e UF", () => {
    expect(validateCompanyForm({ cnpj: "11.222.333/0001-81", razaoSocial: "A", uf: "SP" })).toEqual({})
    const e = validateCompanyForm({ cnpj: "123", razaoSocial: " ", uf: "S" })
    expect(Object.keys(e).sort()).toEqual(["cnpj", "razaoSocial", "uf"])
  })
})

describe("notas fiscais", () => {
  it("soma emitidas no ano e no mês, ignorando canceladas", async () => {
    const { invoiceTotals } = await import("./logic")
    const t = invoiceTotals(
      [
        { issueDate: "2026-12-02", amountCents: 1000, status: "emitida" },
        { issueDate: "2026-11-02", amountCents: 500, status: "emitida" },
        { issueDate: "2026-12-03", amountCents: 9999, status: "cancelada" },
        { issueDate: "2025-12-03", amountCents: 7, status: "emitida" },
      ],
      2026,
      "2026-12",
    )
    expect(t).toEqual({ year: 1500, month: 1000 })
  })
})
