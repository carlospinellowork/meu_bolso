import Dexie from "dexie"
import { describe, expect, it } from "vitest"
import { DEFAULT_CATEGORIES, PREVIOUS_CATEGORY_COLORS } from "./catalog"
import { MeuBolsoDB } from "./database"

describe("migração v2 (nova paleta)", () => {
  it("recolore só categorias padrão com a cor antiga", async () => {
    const name = "mig-test-" + Math.random()
    const old = new Dexie(name)
    old.version(1).stores({ categories: "id" })
    await old.open()
    await old.table("categories").bulkPut([
      { id: "cat-salario", name: "Salário", color: PREVIOUS_CATEGORY_COLORS["cat-salario"] },
      { id: "cat-mercado", name: "Mercado", color: "#123456" },
      { id: "custom", name: "Minha", color: "#0F6E5E" },
    ])
    old.close()

    const db = new MeuBolsoDB(name)
    await db.open()
    const byId = Object.fromEntries((await db.categories.toArray()).map((c) => [c.id, c.color]))
    expect(byId["cat-salario"]).toBe(DEFAULT_CATEGORIES.find((c) => c.id === "cat-salario")!.color)
    expect(byId["cat-mercado"]).toBe("#123456")
    expect(byId["custom"]).toBe("#0F6E5E")
    db.close()
  })
})
