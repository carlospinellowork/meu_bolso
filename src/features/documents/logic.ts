// Regras puras do cofre de documentos (sem acesso a banco) — testáveis.
import { DOC_CATEGORY_LABEL, DOC_TYPE_BY_ID } from "@/db/catalog"
import type { DocCategory, DocumentRecord } from "@/db/types"
import { addDays, diffDays, formatMonthShort, type ISODate, type YearMonth } from "@/lib/dates"
import { normalizeText } from "@/lib/utils"

export interface SearchTextInput {
  title: string
  tags: string[]
  notes?: string
  fileNames: string[]
  docType?: string | null
  category?: DocCategory
}

/** Texto normalizado (minúsculas, sem acentos) usado na busca do cofre. */
export function buildSearchText(input: SearchTextInput): string {
  const typeLabel = input.docType ? (DOC_TYPE_BY_ID[input.docType]?.label ?? "") : ""
  const categoryLabel = input.category ? DOC_CATEGORY_LABEL[input.category] : ""
  return normalizeText(
    [input.title, input.tags.join(" "), input.notes ?? "", input.fileNames.join(" "), typeLabel, categoryLabel]
      .join(" ")
      .replace(/\s+/g, " ")
      .trim(),
  )
}

export function parseTags(text: string): string[] {
  const seen = new Set<string>()
  const out: string[] = []
  for (const raw of text.split(",")) {
    const t = raw.trim()
    const key = t.toLowerCase()
    if (t && !seen.has(key)) {
      seen.add(key)
      out.push(t)
    }
  }
  return out
}

export function categoryForType(docType: string | null | undefined, fallback: DocCategory = "outro"): DocCategory {
  return (docType && DOC_TYPE_BY_ID[docType]?.category) || fallback
}

export type ExpiryState = "expired" | "soon" | "ok"

/** Situação da validade: vencido, vence em até `warnDays` dias, ou em dia. */
export function expiryState(expiryDate: ISODate | null | undefined, today: ISODate, warnDays = 60): ExpiryState | null {
  if (!expiryDate) return null
  const d = diffDays(today, expiryDate)
  if (d < 0) return "expired"
  if (d <= warnDays) return "soon"
  return "ok"
}

export interface DocFilter {
  query: string
  category: DocCategory | "todos"
  expiring: boolean
}

export function filterDocuments(docs: DocumentRecord[], f: DocFilter, today: ISODate): DocumentRecord[] {
  const terms = normalizeText(f.query).split(/\s+/).filter(Boolean)
  return docs
    .filter((d) => !d.archivedAt)
    .filter((d) => f.category === "todos" || d.category === f.category)
    .filter((d) => {
      if (!f.expiring) return true
      const s = expiryState(d.expiryDate, today)
      return s === "expired" || s === "soon"
    })
    .filter((d) => terms.every((t) => d.searchText.includes(t)))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
}

export function categoryCounts(docs: DocumentRecord[]): Map<DocCategory, number> {
  const m = new Map<DocCategory, number>()
  for (const d of docs) if (!d.archivedAt) m.set(d.category, (m.get(d.category) ?? 0) + 1)
  return m
}

export function expiringCount(docs: DocumentRecord[], today: ISODate): number {
  return docs.filter((d) => {
    if (d.archivedAt) return false
    const s = expiryState(d.expiryDate, today)
    return s === "expired" || s === "soon"
  }).length
}

/** Título sugerido a partir do tipo e do período. */
export function suggestTitle(docType: string | null | undefined, periodRef?: YearMonth | null, yearRef?: number | null): string {
  const t = docType ? DOC_TYPE_BY_ID[docType] : undefined
  if (!t) return ""
  const base = t.label.replace(/\s*\(.*\)\s*$/, "")
  if (t.period === "mensal" && periodRef) return `${base} — ${formatMonthShort(periodRef)}`
  if (t.period === "anual" && yearRef) return `${base} — ${yearRef}`
  return base
}

/** Data limite do alerta de vencimento (hoje + dias), útil para consultas. */
export function expiryHorizon(today: ISODate, days = 60): ISODate {
  return addDays(today, days)
}

// ───────────── Estado do formulário de metadados ─────────────

export interface DocFormState {
  title: string
  titleTouched: boolean
  docType: string
  entityId: string
  issueDate: string
  expiryDate: string
  periodRef: string
  yearRef: string
  tags: string
  notes: string
}

export function emptyForm(entityId = "pf"): DocFormState {
  return {
    title: "",
    titleTouched: false,
    docType: "outro",
    entityId,
    issueDate: "",
    expiryDate: "",
    periodRef: "",
    yearRef: "",
    tags: "",
    notes: "",
  }
}

export function docToForm(d: DocumentRecord): DocFormState {
  return {
    title: d.title,
    titleTouched: true,
    docType: d.docType ?? "outro",
    entityId: d.entityId ?? "pf",
    issueDate: d.issueDate ?? "",
    expiryDate: d.expiryDate ?? "",
    periodRef: d.periodRef ?? "",
    yearRef: d.yearRef ? String(d.yearRef) : "",
    tags: d.tags.join(", "),
    notes: d.notes ?? "",
  }
}

export interface DocumentInput {
  title: string
  category: DocCategory
  docType: string | null
  entityId: string | null
  issueDate: ISODate | null
  expiryDate: ISODate | null
  periodRef: YearMonth | null
  yearRef: number | null
  tags: string[]
  notes: string
}

export function formToInput(f: DocFormState): DocumentInput {
  const info = DOC_TYPE_BY_ID[f.docType]
  const year = Number(f.yearRef)
  return {
    title: f.title.trim() || suggestTitle(f.docType, f.periodRef || null, year || null) || "Documento",
    category: categoryForType(f.docType),
    docType: f.docType || null,
    entityId: f.entityId || null,
    issueDate: f.issueDate || null,
    expiryDate: info?.hasExpiry && f.expiryDate ? f.expiryDate : null,
    periodRef: info?.period === "mensal" && f.periodRef ? f.periodRef : null,
    yearRef: info?.period === "anual" && Number.isInteger(year) && year > 1900 ? year : null,
    tags: parseTags(f.tags),
    notes: f.notes.trim(),
  }
}
