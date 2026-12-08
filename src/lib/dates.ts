// Datas de calendário são strings "YYYY-MM-DD" e meses "YYYY-MM", sem fuso horário.

export type ISODate = string // YYYY-MM-DD
export type YearMonth = string // YYYY-MM

const pad = (n: number) => String(n).padStart(2, "0")

export function todayISO(now: Date = new Date()): ISODate {
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

export function currentMonth(now: Date = new Date()): YearMonth {
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}`
}

export function parseISODate(d: ISODate): { y: number; m: number; d: number } {
  const [y, m, day] = d.split("-").map(Number)
  return { y, m, d: day }
}

export function makeDate(y: number, m: number, d: number): ISODate {
  return `${y}-${pad(m)}-${pad(d)}`
}

export function daysInMonth(y: number, m: number): number {
  return new Date(y, m, 0).getDate()
}

export function monthOf(d: ISODate): YearMonth {
  return d.slice(0, 7)
}

/** Soma meses a um "YYYY-MM". */
export function addMonthsYM(ym: YearMonth, n: number): YearMonth {
  const [y, m] = ym.split("-").map(Number)
  const idx = y * 12 + (m - 1) + n
  return `${Math.floor(idx / 12)}-${pad((idx % 12) + 1)}`
}

/**
 * Soma meses a uma data mantendo o dia; se o mês de destino for mais curto,
 * usa o último dia (31/01 + 1 mês = 28/02 ou 29/02), sem "transbordar".
 */
export function addMonths(date: ISODate, n: number, preferredDay?: number): ISODate {
  const { d } = parseISODate(date)
  const ym = addMonthsYM(monthOf(date), n)
  const [y, m] = ym.split("-").map(Number)
  const day = Math.min(preferredDay ?? d, daysInMonth(y, m))
  return makeDate(y, m, day)
}

export function addDays(date: ISODate, n: number): ISODate {
  const { y, m, d } = parseISODate(date)
  const dt = new Date(y, m - 1, d + n)
  return todayISO(dt)
}

/** Diferença em dias inteiros (b - a). */
export function diffDays(a: ISODate, b: ISODate): number {
  const pa = parseISODate(a)
  const pb = parseISODate(b)
  const ta = Date.UTC(pa.y, pa.m - 1, pa.d)
  const tb = Date.UTC(pb.y, pb.m - 1, pb.d)
  return Math.round((tb - ta) / 86_400_000)
}

export function monthRange(ym: YearMonth): { start: ISODate; end: ISODate } {
  const [y, m] = ym.split("-").map(Number)
  return { start: makeDate(y, m, 1), end: makeDate(y, m, daysInMonth(y, m)) }
}

export function formatDateBR(d: ISODate | undefined | null): string {
  if (!d) return ""
  const { y, m, d: day } = parseISODate(d)
  return `${pad(day)}/${pad(m)}/${y}`
}

export function formatDateShort(d: ISODate): string {
  const { m, d: day } = parseISODate(d)
  return `${pad(day)}/${pad(m)}`
}

const monthNames = [
  "janeiro", "fevereiro", "março", "abril", "maio", "junho",
  "julho", "agosto", "setembro", "outubro", "novembro", "dezembro",
]

export function formatMonthLong(ym: YearMonth): string {
  const [y, m] = ym.split("-").map(Number)
  return `${monthNames[m - 1]} de ${y}`
}

export function formatMonthShort(ym: YearMonth): string {
  const [y, m] = ym.split("-").map(Number)
  return `${monthNames[m - 1].slice(0, 3)}/${String(y).slice(2)}`
}

export function formatRelativeDays(days: number): string {
  if (days === 0) return "hoje"
  if (days === 1) return "amanhã"
  if (days === -1) return "ontem"
  if (days > 0) return `em ${days} dias`
  return `há ${-days} dias`
}

export function nowISO(): string {
  return new Date().toISOString()
}
