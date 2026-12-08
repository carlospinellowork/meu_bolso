// Pacote ZIP (não criptografado) com os documentos da comprovação de renda.
import { zipSync } from "fflate"
import { db } from "@/db/database"
import { formatDateBR, formatMonthLong, type YearMonth } from "@/lib/dates"
import { formatMoney } from "@/lib/money"
import { normalizeText } from "@/lib/utils"
import type { IncomeSummary, ItemResult } from "./checklist"

/** Nome seguro para arquivo/pasta: sem acentos, sem caracteres especiais. */
export function safeName(s: string, max = 60): string {
  const out = normalizeText(s)
    .replace(/[^a-z0-9._-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^[-.]+|[-.]+$/g, "")
    .slice(0, max)
  return out || "arquivo"
}

export function folderName(index: number, label: string): string {
  return `${String(index + 1).padStart(2, "0")}-${safeName(label, 40)}`
}

/** Garante caminhos únicos dentro do ZIP acrescentando -2, -3... antes da extensão. */
export function uniquePath(path: string, used: Set<string>): string {
  if (!used.has(path)) {
    used.add(path)
    return path
  }
  const i = path.lastIndexOf(".")
  const base = i > path.lastIndexOf("/") ? path.slice(0, i) : path
  const ext = i > path.lastIndexOf("/") ? path.slice(i) : ""
  let n = 2
  while (used.has(`${base}-${n}${ext}`)) n++
  const p = `${base}-${n}${ext}`
  used.add(p)
  return p
}

export function buildSummaryText(params: {
  results: ItemResult[]
  months: YearMonth[]
  income: IncomeSummary
  selectedDocIds: Set<string>
  generatedAt: string
}): string {
  const { results, months, income, selectedDocIds, generatedAt } = params
  const L: string[] = []
  L.push("COMPROVAÇÃO DE RENDA — pacote de documentos")
  L.push(`Gerado em ${formatDateBR(generatedAt)} pelo Meu Bolso`)
  L.push(`Período: ${formatMonthLong(months[0])} a ${formatMonthLong(months[months.length - 1])} (${months.length} meses)`)
  L.push("")
  L.push("RECEBIMENTOS REGISTRADOS NO PERÍODO")
  L.push(`Total: ${formatMoney(income.totalCents)}`)
  L.push(`Média mensal: ${formatMoney(income.averageCents)}`)
  for (const m of income.byMonth) L.push(`  ${m.month}: ${formatMoney(m.cents)}`)
  L.push("")
  L.push("DOCUMENTOS")
  results.forEach((r, i) => {
    const chosen = r.documents.filter((d) => selectedDocIds.has(d.id))
    const status = r.status === "completo" ? "completo" : r.status === "parcial" ? "parcial" : "ausente"
    L.push(`${i + 1}. ${r.item.label}${r.item.optional ? " (opcional)" : ""} — ${status}`)
    for (const d of chosen) L.push(`   - ${d.title}`)
    if (r.missingMonths.length > 0) L.push(`   Meses faltantes: ${r.missingMonths.join(", ")}`)
    if (r.missingTypes.length > 0) L.push(`   Itens faltantes: ${r.missingTypes.join(", ")}`)
  })
  L.push("")
  L.push("AVISOS")
  L.push("- Este pacote NÃO é criptografado e serve para envio manual. Compartilhe só com quem precisa.")
  L.push("- Este checklist organiza documentos comumente solicitados; cada instituição define o que aceita.")
  L.push("- O Meu Bolso não garante aceitação nem emite documentos que exigem profissional habilitado.")
  return L.join("\n") + "\n"
}

function extOf(name: string): string {
  const i = name.lastIndexOf(".")
  return i > 0 ? name.slice(i).toLowerCase() : ""
}

export async function buildProofZip(params: {
  results: ItemResult[]
  months: YearMonth[]
  income: IncomeSummary
  selectedDocIds: Set<string>
}): Promise<{ blob: Blob; fileCount: number }> {
  const { results, selectedDocIds } = params
  const entries: Record<string, [Uint8Array, { level: 0 }]> = {}
  const used = new Set<string>()
  let fileCount = 0

  for (let i = 0; i < results.length; i++) {
    const r = results[i]
    const folder = folderName(i, r.item.label)
    for (const d of r.documents) {
      if (!selectedDocIds.has(d.id)) continue
      const files = (await db.files.where("documentId").equals(d.id).toArray()).sort((a, b) => a.createdAt.localeCompare(b.createdAt))
      for (let n = 0; n < files.length; n++) {
        const f = files[n]
        const suffix = files.length > 1 ? `-${n + 1}` : ""
        const base = `${d.periodRef ? `${d.periodRef}_` : d.yearRef ? `${d.yearRef}_` : ""}${safeName(d.title)}${suffix}${extOf(f.name)}`
        const path = uniquePath(`${folder}/${base}`, used)
        entries[path] = [new Uint8Array(await f.blob.arrayBuffer()), { level: 0 }] // JPEG/PDF já são comprimidos
        fileCount++
      }
    }
  }

  const summary = buildSummaryText({ ...params, generatedAt: new Date().toISOString().slice(0, 10) })
  entries["resumo.txt"] = [new TextEncoder().encode(summary), { level: 0 }]
  const zipped = zipSync(entries)
  return { blob: new Blob([zipped as BlobPart], { type: "application/zip" }), fileCount }
}
