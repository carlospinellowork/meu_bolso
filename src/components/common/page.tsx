"use client"

import * as React from "react"
import { ChevronLeft, ChevronRight, type LucideIcon } from "lucide-react"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { addMonthsYM, formatMonthLong, type YearMonth } from "@/lib/dates"
import { formatMoney, type Cents } from "@/lib/money"

export function PageHeader({
  title,
  description,
  actions,
  className,
}: {
  title: string
  description?: React.ReactNode
  actions?: React.ReactNode
  className?: string
}) {
  return (
    <header className={cn("flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between", className)}>
      <div className="min-w-0 space-y-1">
        <h1 className="text-[1.65rem] font-semibold tracking-[-0.02em] md:text-[2rem]">{title}</h1>
        {description && <p className="text-sm text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  )
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className,
}: {
  icon: LucideIcon
  title: string
  description?: React.ReactNode
  action?: React.ReactNode
  className?: string
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed bg-card/50 px-6 py-12 text-center",
        className,
      )}
    >
      <div className="flex size-12 items-center justify-center rounded-2xl bg-accent text-accent-foreground">
        <Icon className="size-6" strokeWidth={1.75} />
      </div>
      <div className="max-w-sm space-y-1">
        <p className="font-medium">{title}</p>
        {description && <p className="text-sm text-muted-foreground">{description}</p>}
      </div>
      {action}
    </div>
  )
}

/** Valor monetário com cor semântica opcional. */
export function Money({
  cents,
  tone = "neutral",
  signed = false,
  className,
}: {
  cents: Cents
  tone?: "neutral" | "income" | "expense" | "auto"
  signed?: boolean
  className?: string
}) {
  const t = tone === "auto" ? (cents < 0 ? "expense" : "income") : tone
  const prefix = signed ? (t === "expense" ? "− " : t === "income" ? "+ " : "") : ""
  const value = signed ? Math.abs(cents) : cents
  return (
    <span
      className={cn(
        "tabular whitespace-nowrap",
        t === "income" && "text-income",
        t === "expense" && "text-expense",
        className,
      )}
    >
      {prefix}
      {formatMoney(value)}
    </span>
  )
}

export function Panel({
  title,
  description,
  action,
  children,
  className,
  bodyClassName,
}: {
  title?: React.ReactNode
  description?: React.ReactNode
  action?: React.ReactNode
  children: React.ReactNode
  className?: string
  bodyClassName?: string
}) {
  return (
    <section className={cn("rounded-2xl border bg-card text-card-foreground", className)}>
      {(title || action) && (
        <div className="flex items-start justify-between gap-3 px-4 pt-4 md:px-5">
          <div className="min-w-0">
            {title && <h2 className="text-[0.95rem] font-semibold">{title}</h2>}
            {description && <p className="mt-0.5 text-xs text-muted-foreground">{description}</p>}
          </div>
          {action}
        </div>
      )}
      <div className={cn("p-4 md:p-5", (title || action) && "pt-3 md:pt-3", bodyClassName)}>{children}</div>
    </section>
  )
}

export function Stat({
  label,
  value,
  hint,
  icon: Icon,
  tone = "neutral",
  className,
}: {
  label: string
  value: React.ReactNode
  hint?: React.ReactNode
  icon?: LucideIcon
  tone?: "neutral" | "income" | "expense" | "warning" | "primary"
  className?: string
}) {
  return (
    <div className={cn("rounded-2xl border bg-card p-4", className)}>
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-muted-foreground">{label}</span>
        {Icon && (
          <span
            className={cn(
              "flex size-8 items-center justify-center rounded-full bg-muted text-muted-foreground",
              tone === "income" && "bg-income-soft text-income",
              tone === "expense" && "bg-expense-soft text-expense",
              tone === "warning" && "bg-warning-soft text-warning",
              tone === "primary" && "bg-accent text-accent-foreground",
            )}
          >
            <Icon className="size-4" strokeWidth={1.75} />
          </span>
        )}
      </div>
      <div className="mt-3 text-[1.35rem] font-semibold tracking-tight tabular md:text-[1.6rem]">{value}</div>
      {hint && <div className="mt-1 text-xs text-muted-foreground">{hint}</div>}
    </div>
  )
}

export function MonthSwitcher({ value, onChange }: { value: YearMonth; onChange: (m: YearMonth) => void }) {
  return (
    <div className="inline-flex items-center gap-1 rounded-full bg-card p-1 shadow-card">
      <Button variant="ghost" size="icon-sm" aria-label="Mês anterior" onClick={() => onChange(addMonthsYM(value, -1))}>
        <ChevronLeft />
      </Button>
      <span className="inline-block min-w-36 text-center text-sm font-medium first-letter:uppercase">{formatMonthLong(value)}</span>
      <Button variant="ghost" size="icon-sm" aria-label="Próximo mês" onClick={() => onChange(addMonthsYM(value, 1))}>
        <ChevronRight />
      </Button>
    </div>
  )
}

export function Segmented<T extends string>({
  value,
  onChange,
  options,
  className,
}: {
  value: T
  onChange: (v: T) => void
  options: { value: T; label: string }[]
  className?: string
}) {
  return (
    <div className={cn("inline-flex rounded-full bg-muted p-1", className)} role="tablist">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="tab"
          aria-selected={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn(
            "flex-1 rounded-full px-3.5 py-1.5 text-sm font-medium whitespace-nowrap text-muted-foreground transition-all",
            value === o.value && "bg-card text-foreground shadow-[0_1px_3px_rgb(16_20_45/0.12)] dark:bg-accent dark:text-accent-foreground",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function ProgressBar({
  value,
  max,
  tone = "primary",
  className,
}: {
  value: number
  max: number
  tone?: "primary" | "warning" | "expense" | "auto"
  className?: string
}) {
  const pct = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0
  const t = tone === "auto" ? (pct >= 100 ? "expense" : pct >= 80 ? "warning" : "primary") : tone
  return (
    <div className={cn("h-2 w-full overflow-hidden rounded-full bg-muted", className)}>
      <div
        className={cn(
          "h-full rounded-full transition-[width] duration-500",
          t === "primary" && "bg-primary",
          t === "warning" && "bg-warning",
          t === "expense" && "bg-expense",
        )}
        style={{ width: `${pct}%` }}
      />
    </div>
  )
}

export function Pill({
  children,
  tone = "neutral",
  className,
}: {
  children: React.ReactNode
  tone?: "neutral" | "income" | "expense" | "warning" | "info" | "primary"
  className?: string
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium whitespace-nowrap",
        tone === "neutral" && "bg-muted text-muted-foreground",
        tone === "income" && "bg-income-soft text-income",
        tone === "expense" && "bg-expense-soft text-expense",
        tone === "warning" && "bg-warning-soft text-warning",
        tone === "info" && "bg-info-soft text-info",
        tone === "primary" && "bg-accent text-accent-foreground",
        className,
      )}
    >
      {children}
    </span>
  )
}

export function MoneyStatValue({ cents }: { cents: Cents }) {
  return <>{formatMoney(cents)}</>
}
