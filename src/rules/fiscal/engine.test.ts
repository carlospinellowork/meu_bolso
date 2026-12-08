import { describe, expect, it } from "vitest"
import type { Obligation } from "@/db/types"
import { planObligations, type ObligationDraft, type PlanInput } from "./engine"
import { FISCAL_RULES, getMeiAnnualLimit } from "./index"

const TODAY = "2026-12-08"
const mei = { entityId: "pj1", regime: "mei" as const, situacao: "ativa" as const, abertura: "2020-01-10", dasMonthlyCents: 8690 }

function input(over: Partial<PlanInput> = {}): PlanInput {
  return { today: TODAY, company: mei, existing: [], contracts: [], documents: [], ...over }
}
function asExisting(d: ObligationDraft, over: Partial<Obligation> = {}): Obligation {
  return { ...d, id: `id-${d.ruleKey ?? d.sourceId}`, createdAt: "2026-01-01T00:00:00.000Z", updatedAt: "2026-01-01T00:00:00.000Z", ...over }
}
const keys = (ds: ObligationDraft[]) => ds.map((d) => d.ruleKey).filter(Boolean)

describe("regras fiscais", () => {
  it("expõe o limite MEI como pendente de confirmação, com fonte", () => {
    const p = getMeiAnnualLimit()
    expect(p.valueCents).toBe(8100000)
    expect(p.confirmation).toBe("pendente_confirmacao")
    expect(p.sources.length).toBeGreaterThan(0)
    for (const r of FISCAL_RULES.rules) expect(r.sources.length).toBeGreaterThan(0)
  })
})

describe("DAS", () => {
  it("gera janela de 3 meses atrás a 2 à frente, vencendo dia 20", () => {
    const plan = planObligations(input())
    const das = plan.create.filter((d) => d.kind === "das")
    expect(das.map((d) => d.ruleKey)).toEqual([
      "das:2026-08",
      "das:2026-09",
      "das:2026-10",
      "das:2026-11",
      "das:2026-12",
      "das:2027-01",
    ])
    const nov = das.find((d) => d.ruleKey === "das:2026-11")!
    expect(nov.dueDate).toBe("2026-12-20")
    expect(nov.confirmation).toBe("confirmada")
    expect(nov.amountCents).toBe(8690)
    expect(nov.origin).toBe("regra")
    expect(das.find((d) => d.ruleKey === "das:2026-12")!.dueDate).toBe("2027-01-20")
  })

  it("não gera DAS/DASN sem empresa MEI, mas gera IRPF", () => {
    for (const company of [null, { ...mei, regime: "simples" as const }]) {
      const plan = planObligations(input({ company }))
      expect(plan.create.some((d) => d.kind === "das" || d.kind === "dasn_simei")).toBe(false)
      expect(keys(plan.create)).toContain("irpf:2027")
    }
  })

  it("não gera competências anteriores à abertura", () => {
    const plan = planObligations(input({ company: { ...mei, abertura: "2026-10-05" } }))
    expect(keys(plan.create).filter((k) => k!.startsWith("das:"))).toEqual(["das:2026-10", "das:2026-11", "das:2026-12", "das:2027-01"])
  })

  it("não duplica obrigações já existentes", () => {
    const first = planObligations(input())
    const existing = first.create.map((d) => asExisting(d))
    const second = planObligations(input({ existing }))
    expect(second.create).toEqual([])
    expect(second.update).toEqual([])
  })

  it("respeita concluídas e editadas, mesmo com versão de regra diferente", () => {
    const first = planObligations(input())
    const existing = first.create.map((d) =>
      asExisting({ ...d, ruleVersion: "0.9.0" }, d.ruleKey === "das:2026-11" ? { doneAt: "2026-12-05" } : d.ruleKey === "das:2026-12" ? { updatedAt: "2026-12-01T00:00:00.000Z" } : {}),
    )
    const plan = planObligations(input({ existing }))
    expect(plan.create).toEqual([])
    const ids = plan.update.map((u) => u.id)
    expect(ids).not.toContain("id-das:2026-11")
    expect(ids).not.toContain("id-das:2026-12")
    expect(ids).toContain("id-das:2026-10")
  })
})

describe("DASN-SIMEI e IRPF", () => {
  it("gera DASN do ano corrente (prazo em maio do ano seguinte) e ignora a vencida", () => {
    const plan = planObligations(input())
    const dasn = plan.create.filter((d) => d.kind === "dasn_simei")
    expect(dasn.map((d) => [d.ruleKey, d.dueDate])).toEqual([["dasn:2026", "2027-05-31"]])
  })

  it("em março inclui a DASN do ano anterior e a do corrente", () => {
    const plan = planObligations(input({ today: "2026-03-10" }))
    const dasn = plan.create.filter((d) => d.kind === "dasn_simei")
    expect(dasn.map((d) => d.ruleKey)).toEqual(["dasn:2025", "dasn:2026"])
    expect(dasn[0].dueDate).toBe("2026-05-31")
  })

  it("IRPF vem como pendente de confirmação com fonte", () => {
    const irpf = planObligations(input()).create.filter((d) => d.kind === "irpf")
    expect(irpf.map((d) => [d.ruleKey, d.dueDate])).toEqual([["irpf:2027", "2027-05-29"]])
    expect(irpf[0].confirmation).toBe("pendente_confirmacao")
    expect(irpf[0].sourceUrl).toContain("gov.br")
    expect(irpf[0].entityId).toBe("pf")
  })
})

describe("derivadas", () => {
  const contract = { id: "c1", entityId: "pf", title: "Aluguel sala", counterparty: "Imob", endDate: "2027-03-31", noticeDays: 30, valueCents: 150000 }

  it("contrato usa endDate - noticeDays; sem aviso usa endDate", () => {
    const a = planObligations(input({ company: null, contracts: [contract] }))
    const d1 = a.create.find((d) => d.sourceId === "c1")!
    expect(d1.dueDate).toBe("2027-03-01")
    expect(d1.origin).toBe("derivada")
    expect(d1.kind).toBe("contrato")
    const b = planObligations(input({ company: null, contracts: [{ ...contract, noticeDays: null }] }))
    expect(b.create.find((d) => d.sourceId === "c1")!.dueDate).toBe("2027-03-31")
  })

  it("documento com validade avisa 30 dias antes", () => {
    const plan = planObligations(input({ company: null, documents: [{ id: "d1", entityId: "pf", title: "CNH", expiryDate: "2027-02-10" }] }))
    const d = plan.create.find((x) => x.sourceId === "d1")!
    expect(d.dueDate).toBe("2027-01-11")
    expect(d.kind).toBe("documento")
  })

  it("atualiza a data se o contrato mudar, sem duplicar", () => {
    const first = planObligations(input({ company: null, contracts: [contract] }))
    const existing = first.create.filter((d) => d.sourceId).map((d) => asExisting(d))
    const plan = planObligations(input({ company: null, existing, contracts: [{ ...contract, endDate: "2027-04-30" }] }))
    expect(plan.create.filter((d) => d.sourceId)).toEqual([])
    expect(plan.update).toHaveLength(1)
    expect(plan.update[0].patch.dueDate).toBe("2027-03-31")
  })

  it("remove a derivada pendente se o contrato for apagado, mas preserva a concluída", () => {
    const first = planObligations(input({ company: null, contracts: [contract], documents: [{ id: "d1", entityId: null, title: "X", expiryDate: "2027-02-10" }] }))
    const existing = first.create
      .filter((d) => d.sourceId)
      .map((d) => asExisting(d, d.sourceId === "d1" ? { doneAt: "2026-12-01" } : {}))
    const plan = planObligations(input({ company: null, existing, contracts: [], documents: [] }))
    expect(plan.remove).toEqual(["id-c1"])
  })

  it("não cria alerta para contrato encerrado há muito tempo", () => {
    const plan = planObligations(input({ company: null, contracts: [{ ...contract, endDate: "2025-01-31", noticeDays: null }] }))
    expect(plan.create.some((d) => d.sourceId === "c1")).toBe(false)
  })
})
