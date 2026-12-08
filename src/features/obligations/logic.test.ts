import { describe, expect, it } from "vitest"
import type { Obligation } from "@/db/types"
import { dasCompetence, groupObligations, provenanceOf, upcomingObligations } from "./logic"

const mk = (id: string, dueDate: string, over: Partial<Obligation> = {}): Obligation => ({
  id,
  title: id,
  kind: "manual",
  dueDate,
  origin: "manual",
  confirmation: "confirmada",
  createdAt: "",
  updatedAt: "",
  ...over,
})

describe("agenda", () => {
  const today = "2026-12-08"
  const list = [
    mk("atrasada", "2026-12-01"),
    mk("hoje", "2026-12-08"),
    mk("sete", "2026-12-15"),
    mk("oito", "2026-12-16"),
    mk("trinta", "2027-01-07"),
    mk("depois", "2027-01-08"),
    mk("feita-recente", "2026-12-01", { doneAt: "2026-12-02" }),
    mk("feita-antiga", "2026-01-01", { doneAt: "2026-01-02" }),
  ]

  it("agrupa por faixa e esconde concluídas antigas", () => {
    const g = Object.fromEntries(groupObligations(list, today).map((x) => [x.id, x.items.map((i) => i.id)]))
    expect(g.atrasadas).toEqual(["atrasada"])
    expect(g["7dias"]).toEqual(["hoje", "sete"])
    expect(g["30dias"]).toEqual(["oito", "trinta"])
    expect(g.depois).toEqual(["depois"])
    expect(g.concluidas).toEqual(["feita-recente"])
  })

  it("upcoming inclui atrasadas, exclui concluídas e respeita o limite", () => {
    expect(upcomingObligations(list, today, 7).map((o) => o.id)).toEqual(["atrasada", "hoje", "sete"])
  })

  it("procedência diferencia confirmada, a confirmar e manual", () => {
    expect(provenanceOf({ origin: "regra", confirmation: "confirmada" })).toBe("confirmada")
    expect(provenanceOf({ origin: "regra", confirmation: "pendente_confirmacao" })).toBe("confirmar")
    expect(provenanceOf({ origin: "manual", confirmation: "confirmada" })).toBe("manual")
  })

  it("extrai a competência do DAS", () => {
    expect(dasCompetence({ ruleKey: "das:2026-11" })).toBe("2026-11")
    expect(dasCompetence({ ruleKey: "dasn:2026" })).toBeNull()
  })
})
