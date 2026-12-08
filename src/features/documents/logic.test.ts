import { describe, expect, it } from "vitest"
import type { DocumentRecord } from "@/db/types"
import {
  buildSearchText,
  categoryCounts,
  expiryState,
  filterDocuments,
  formToInput,
  emptyForm,
  parseTags,
  suggestTitle,
} from "./logic"

const doc = (p: Partial<DocumentRecord>): DocumentRecord => ({
  id: "x",
  createdAt: "2026-01-01T00:00:00Z",
  updatedAt: "2026-01-01T00:00:00Z",
  title: "T",
  category: "outro",
  tags: [],
  fileCount: 1,
  totalSize: 1,
  searchText: "",
  ...p,
})

describe("buildSearchText", () => {
  it("normaliza título, tags, notas, arquivos e rótulo do tipo", () => {
    const s = buildSearchText({
      title: "Extrato Itaú",
      tags: ["Banco", "PJ"],
      notes: "Mês de Novembro",
      fileNames: ["EXTRATO_nov.pdf"],
      docType: "extrato_bancario",
      category: "bancario",
    })
    expect(s).toContain("extrato itau")
    expect(s).toContain("banco pj")
    expect(s).toContain("mes de novembro")
    expect(s).toContain("extrato_nov.pdf")
    expect(s).toContain("extrato bancario")
    expect(s).toContain("bancario")
  })
})

describe("parseTags", () => {
  it("separa por vírgula, remove vazios e duplicados", () => {
    expect(parseTags(" a, b ,, A, c ")).toEqual(["a", "b", "c"])
  })
})

describe("expiryState", () => {
  it("classifica vencido, a vencer e em dia", () => {
    expect(expiryState("2026-11-30", "2026-12-08")).toBe("expired")
    expect(expiryState("2026-12-20", "2026-12-08")).toBe("soon")
    expect(expiryState("2027-12-20", "2026-12-08")).toBe("ok")
    expect(expiryState(null, "2026-12-08")).toBeNull()
  })
})

describe("filterDocuments", () => {
  const docs = [
    doc({ id: "1", category: "identidade", searchText: "cnh carlos", expiryDate: "2026-12-20", updatedAt: "2026-02-01" }),
    doc({ id: "2", category: "fiscal", searchText: "das novembro", updatedAt: "2026-03-01" }),
    doc({ id: "3", category: "fiscal", searchText: "das outubro", archivedAt: "2026-01-01" }),
  ]
  it("busca por texto sem acento, ordena por recente e ignora arquivados", () => {
    const r = filterDocuments(docs, { query: "DAS", category: "todos", expiring: false }, "2026-12-08")
    expect(r.map((d) => d.id)).toEqual(["2"])
  })
  it("filtra por categoria e vencimento", () => {
    expect(filterDocuments(docs, { query: "", category: "fiscal", expiring: false }, "2026-12-08")).toHaveLength(1)
    expect(filterDocuments(docs, { query: "", category: "todos", expiring: true }, "2026-12-08").map((d) => d.id)).toEqual(["1"])
  })
  it("conta por categoria", () => {
    expect(categoryCounts(docs).get("fiscal")).toBe(1)
  })
})

describe("título e formulário", () => {
  it("sugere título com período", () => {
    expect(suggestTitle("extrato_bancario", "2026-11")).toBe("Extrato bancário — nov/26")
    expect(suggestTitle("dasn_simei", null, 2025)).toContain("2025")
    expect(suggestTitle("cnh")).toBe("CNH")
  })
  it("deriva categoria do tipo e descarta campos que o tipo não usa", () => {
    const f = { ...emptyForm(), docType: "cnh", expiryDate: "2030-01-01", periodRef: "2026-01", yearRef: "2025" }
    const i = formToInput(f)
    expect(i.category).toBe("identidade")
    expect(i.expiryDate).toBe("2030-01-01")
    expect(i.periodRef).toBeNull()
    expect(i.yearRef).toBeNull()
    expect(i.title).toBe("CNH")
  })
})
