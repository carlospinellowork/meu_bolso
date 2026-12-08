"use client"

import * as React from "react"
import { MonthSwitcher } from "@/components/common/page"
import type { Obligation } from "@/db/types"
import { daysInMonth, makeDate, type YearMonth } from "@/lib/dates"
import { cn } from "@/lib/utils"
import { ObligationRow } from "./obligation-row"

const WEEKDAYS = ["D", "S", "T", "Q", "Q", "S", "S"]

interface Handlers {
  today: string
  onOpen: (o: Obligation) => void
  onComplete: (o: Obligation) => void
  onUndo: (o: Obligation) => void
}

export function MonthView({ obligations, ...h }: { obligations: Obligation[] } & Handlers) {
  const [month, setMonth] = React.useState<YearMonth>(h.today.slice(0, 7))
  const [selected, setSelected] = React.useState<string | null>(null)
  const [y, m] = month.split("-").map(Number)
  const offset = new Date(y, m - 1, 1).getDay()
  const total = daysInMonth(y, m)

  const byDay = React.useMemo(() => {
    const map = new Map<string, Obligation[]>()
    for (const o of obligations) {
      if (o.archivedAt || !o.dueDate.startsWith(month)) continue
      map.set(o.dueDate, [...(map.get(o.dueDate) ?? []), o])
    }
    return map
  }, [obligations, month])

  const shown = selected
    ? (byDay.get(selected) ?? [])
    : [...byDay.values()].flat().sort((a, b) => a.dueDate.localeCompare(b.dueDate))

  return (
    <div className="space-y-4">
      <div className="flex justify-center">
        <MonthSwitcher
          value={month}
          onChange={(v) => {
            setMonth(v)
            setSelected(null)
          }}
        />
      </div>
      <div className="rounded-2xl border bg-card p-3">
        <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-medium text-muted-foreground">
          {WEEKDAYS.map((w, i) => (
            <span key={i}>{w}</span>
          ))}
        </div>
        <div className="mt-1 grid grid-cols-7 gap-1">
          {Array.from({ length: offset }, (_, i) => (
            <span key={`b${i}`} />
          ))}
          {Array.from({ length: total }, (_, i) => {
            const iso = makeDate(y, m, i + 1)
            const items = byDay.get(iso) ?? []
            const pending = items.filter((o) => !o.doneAt)
            const overdue = pending.length > 0 && iso < h.today
            return (
              <button
                key={iso}
                type="button"
                onClick={() => setSelected(selected === iso ? null : iso)}
                aria-label={`Dia ${i + 1}: ${items.length} item(ns)`}
                className={cn(
                  "flex aspect-square flex-col items-center justify-center rounded-lg text-sm transition-colors hover:bg-muted",
                  iso === h.today && "font-semibold ring-1 ring-primary",
                  selected === iso && "bg-accent text-accent-foreground",
                )}
              >
                <span className="tabular">{i + 1}</span>
                <span className="mt-0.5 flex h-1.5 gap-0.5">
                  {items.length > 0 && (
                    <span
                      className={cn(
                        "size-1.5 rounded-full",
                        pending.length === 0 ? "bg-income" : overdue ? "bg-expense" : "bg-warning",
                      )}
                    />
                  )}
                </span>
              </button>
            )
          })}
        </div>
      </div>
      {shown.length === 0 ? (
        <p className="text-center text-sm text-muted-foreground">Nada marcado {selected ? "neste dia" : "neste mês"}.</p>
      ) : (
        <ul className="space-y-2">
          {shown.map((o) => (
            <ObligationRow key={o.id} o={o} {...h} />
          ))}
        </ul>
      )}
    </div>
  )
}
