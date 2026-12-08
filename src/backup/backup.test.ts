import { beforeEach, describe, expect, it } from "vitest"
import { MeuBolsoDB } from "@/db/database"
import { buildRecord } from "@/db/repo"
import type { DocumentRecord, FileRecord, Transaction } from "@/db/types"
import { sha256Hex } from "@/lib/ids"
import { applyRestore, createBackup, openBackupFile, previewRestore } from "./index"
import { decryptBytes, encryptBytes } from "./crypto"

let counter = 0
const freshDb = async () => {
  const db = new MeuBolsoDB(`test-${counter++}`)
  await db.open()
  return db
}

async function seed(db: MeuBolsoDB) {
  const t = buildRecord<Transaction>({
    entityId: "pf",
    type: "expense",
    amountCents: 4590,
    date: "2026-12-01",
    description: "Mercado",
    categoryId: "cat-mercado",
    status: "paid",
  })
  await db.transactions.add(t)
  const doc = buildRecord<DocumentRecord>({
    title: "RG",
    category: "identidade",
    docType: "rg",
    tags: [],
    fileCount: 1,
    totalSize: 5,
    searchText: "rg",
  })
  await db.documents.add(doc)
  const bytes = new Uint8Array([1, 2, 3, 4, 5])
  const file = buildRecord<FileRecord>({
    documentId: doc.id,
    name: "rg.jpg",
    mime: "image/jpeg",
    size: 5,
    sha256: await sha256Hex(bytes),
    blob: new Blob([bytes], { type: "image/jpeg" }),
  })
  await db.files.add(file)
  return { t, doc, file }
}

describe("criptografia", () => {
  it("cifra e decifra em vários blocos", async () => {
    const data = crypto.getRandomValues(new Uint8Array(50_000))
    const blob = await encryptBytes(data, "senha-forte", { iterations: 1000, chunkSize: 16_000 })
    const back = await decryptBytes(new Uint8Array(await blob.arrayBuffer()), "senha-forte")
    expect(back).toEqual(data)
  })
  it("rejeita senha errada", async () => {
    const blob = await encryptBytes(new Uint8Array([1, 2, 3]), "senha-forte", { iterations: 1000 })
    await expect(decryptBytes(new Uint8Array(await blob.arrayBuffer()), "errada!!")).rejects.toThrow(/Senha incorreta/)
  })
  it("detecta truncamento", async () => {
    const data = crypto.getRandomValues(new Uint8Array(40_000))
    const blob = await encryptBytes(data, "senha-forte", { iterations: 1000, chunkSize: 16_000 })
    const bytes = new Uint8Array(await blob.arrayBuffer())
    // Remove o último bloco inteiro: o penúltimo não está marcado como último.
    const lastLen = 8_000 + 16
    const truncated = bytes.subarray(0, bytes.length - lastLen - 4)
    await expect(decryptBytes(truncated, "senha-forte")).rejects.toThrow()
  })
})

describe("backup e restauração", () => {
  let source: MeuBolsoDB
  beforeEach(async () => {
    source = await freshDb()
  })

  it("restaura tudo em outro dispositivo preservando relacionamentos e arquivos", async () => {
    const { t, doc, file } = await seed(source)
    const { blob } = await createBackup(source, { kind: "completo", password: "12345678" })

    const target = await freshDb()
    const opened = await openBackupFile(target, blob)
    expect(opened.kind).toBe("needs-password")
    const ok = await openBackupFile(target, blob, "12345678")
    if (ok.kind !== "ok") throw new Error("esperava ok")

    const preview = await previewRestore(target, ok.contents)
    expect(preview.tables.find((x) => x.table === "transactions")?.novos).toBe(1)
    expect(preview.tables.find((x) => x.table === "files")?.novos).toBe(1)
    // categorias padrão (ids fixos) não duplicam
    expect(preview.tables.find((x) => x.table === "categories")?.novos).toBe(0)

    await applyRestore(target, ok.contents, "mesclar")
    expect((await target.transactions.get(t.id))?.amountCents).toBe(4590)
    const f = await target.files.get(file.id)
    expect(f?.documentId).toBe(doc.id)
    expect(new Uint8Array(await f!.blob.arrayBuffer())).toEqual(new Uint8Array([1, 2, 3, 4, 5]))

    // Restaurar de novo não duplica nada.
    await applyRestore(target, ok.contents, "mesclar")
    expect(await target.transactions.count()).toBe(1)
    expect(await target.files.count()).toBe(1)
  })

  it("mesclar mantém a versão mais recente", async () => {
    const { t } = await seed(source)
    const { blob } = await createBackup(source, { kind: "dados", password: "12345678" })
    await source.transactions.update(t.id, { amountCents: 1, updatedAt: "2999-01-01T00:00:00.000Z" })
    const ok = await openBackupFile(source, blob, "12345678")
    if (ok.kind !== "ok") throw new Error()
    const preview = await previewRestore(source, ok.contents)
    expect(preview.tables.find((x) => x.table === "transactions")?.maisRecentesAqui).toBe(1)
    expect(preview.backupIsOlder).toBe(true)
    await applyRestore(source, ok.contents, "mesclar")
    expect((await source.transactions.get(t.id))?.amountCents).toBe(1)
  })

  it("substituir com backup só de dados não apaga arquivos locais", async () => {
    await seed(source)
    const { blob } = await createBackup(source, { kind: "dados", password: "12345678" })
    const ok = await openBackupFile(source, blob, "12345678")
    if (ok.kind !== "ok") throw new Error()
    await source.transactions.add(
      buildRecord<Transaction>({ entityId: "pf", type: "income", amountCents: 1, date: "2026-12-02", description: "extra", status: "paid" }),
    )
    await applyRestore(source, ok.contents, "substituir")
    expect(await source.transactions.count()).toBe(1)
    expect(await source.files.count()).toBe(1)
  })

  it("importa o JSON do app antigo", async () => {
    const legacy = {
      version: "1.2",
      transactions: [
        { id: "11111111-1111-1111-1111-111111111111", description: "Salário", amount: 5000.1, type: "income", category: "Salário", transaction_date: "2026-11-05" },
        { description: "Pão", amount: "12.5", type: "expense", category: "Mercado", transaction_date: "2026-11-06" },
      ],
      goals: [{ title: "Reserva de emergência", target_amount: 10000, current_amount: 2500 }],
      budgets: [{ category: "Mercado", limit_amount: 800, month: "2026-11" }],
      allocations: [],
    }
    const target = await freshDb()
    const ok = await openBackupFile(target, new Blob([JSON.stringify(legacy)]))
    if (ok.kind !== "ok") throw new Error()
    expect(ok.legacy).toBe(true)
    await applyRestore(target, ok.contents, "mesclar")
    const sal = await target.transactions.get("11111111-1111-1111-1111-111111111111")
    expect(sal?.amountCents).toBe(500010)
    expect(sal?.categoryId).toBe("cat-salario")
    const goal = (await target.goals.toArray())[0]
    expect(goal.systemKey).toBe("reserve")
    expect((await target.budgets.toArray())[0].limitCents).toBe(80000)
  })
})
