// Valores monetários são sempre armazenados como inteiros em centavos.

export type Cents = number

const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" })
const brlCompact = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
  notation: "compact",
  maximumFractionDigits: 1,
})

export function formatMoney(cents: Cents): string {
  return brl.format(cents / 100)
}

export function formatMoneyCompact(cents: Cents): string {
  return brlCompact.format(cents / 100)
}

/** Converte um número em reais (ex.: 12.34) para centavos, sem erro de ponto flutuante. */
export function toCents(reais: number): Cents {
  if (!Number.isFinite(reais)) return 0
  return Math.round(reais * 100)
}

export function fromCents(cents: Cents): number {
  return cents / 100
}

/**
 * Interpreta texto digitado pelo usuário: "1.234,56", "1234,5", "1234.56", "R$ 10".
 * Retorna null quando não é um valor válido.
 */
export function parseMoneyInput(text: string): Cents | null {
  const cleaned = text.replace(/[R$\s]/g, "").trim()
  if (!cleaned) return null
  let normalized = cleaned
  if (cleaned.includes(",")) {
    // Formato brasileiro: ponto é milhar, vírgula é decimal.
    normalized = cleaned.replace(/\./g, "").replace(",", ".")
  } else if (/^-?\d{1,3}(\.\d{3})+$/.test(cleaned)) {
    // "1.234" ou "1.234.567" sem vírgula: pontos de milhar.
    normalized = cleaned.replace(/\./g, "")
  }
  if (!/^-?\d+(\.\d+)?$/.test(normalized)) return null
  const n = Number(normalized)
  if (!Number.isFinite(n)) return null
  return toCents(n)
}

/** Formata centavos para preencher um campo de texto ("1234,56"). */
export function centsToInput(cents: Cents | undefined | null): string {
  if (cents === undefined || cents === null) return ""
  return (cents / 100).toFixed(2).replace(".", ",")
}

export function sumCents(values: Cents[]): Cents {
  return values.reduce((acc, v) => acc + v, 0)
}

/** Divide um total em N parcelas inteiras; a diferença de arredondamento vai para a primeira. */
export function splitCents(total: Cents, parts: number): Cents[] {
  if (parts <= 0) return []
  const base = Math.trunc(total / parts)
  const rest = total - base * parts
  return Array.from({ length: parts }, (_, i) => (i === 0 ? base + rest : base))
}
