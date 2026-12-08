"use client"

import { Check, RotateCcw } from "lucide-react"
import { Money, Pill } from "@/components/common/page"
import { OBLIGATION_KIND_LABEL } from "@/db/catalog"
import type { Obligation } from "@/db/types"
import { formatDateBR, formatRelativeDays } from "@/lib/dates"
import { cn } from "@/lib/utils"
import { daysUntilDue } from "../logic"
import { ProvenanceBadge } from "./provenance-badge"

export function ObligationRow({
  o,
  today,
  onOpen,
  onComplete,
  onUndo,
}: {
  o: Obligation
  today: string
  onOpen: (o: Obligation) => void
  onComplete: (o: Obligation) => void
  onUndo: (o: Obligation) => void
}) {
  const done = !!o.doneAt
  const days = daysUntilDue(o, today)
  const overdue = !done && days < 0
  return (
    <li className={cn("flex items-start gap-3 rounded-xl border bg-card p-3", done && "opacity-70")}>
      <button
        type="button"
        aria-label={done ? "Desfazer conclusão" : "Marcar como concluída"}
        onClick={() => (done ? onUndo(o) : onComplete(o))}
        className={cn(
          "mt-0.5 flex size-11 shrink-0 items-center justify-center rounded-full border text-muted-foreground transition-colors hover:bg-muted md:size-9",
          done && "border-transparent bg-income-soft text-income",
        )}
      >
        {done ? <RotateCcw className="size-4" strokeWidth={1.75} /> : <Check className="size-4" strokeWidth={1.75} />}
      </button>
      <div className="min-w-0 flex-1 space-y-1.5">
        <button type="button" onClick={() => onOpen(o)} className="block w-full min-h-11 text-left md:min-h-0">
          <span className={cn("block text-sm font-medium", done && "line-through")}>{o.title}</span>
          <span className="mt-0.5 block text-xs text-muted-foreground">
            {formatDateBR(o.dueDate)}
            {done ? (
              <> · concluída em {formatDateBR(o.doneAt)}</>
            ) : (
              <span className={cn(overdue && "font-medium text-expense")}> · {formatRelativeDays(days)}</span>
            )}
          </span>
        </button>
        <div className="flex flex-wrap items-center gap-1.5">
          <Pill tone="neutral">{OBLIGATION_KIND_LABEL[o.kind]}</Pill>
          <ProvenanceBadge o={o} />
        </div>
      </div>
      {o.amountCents ? (
        <Money cents={o.amountCents} className="mt-1 shrink-0 text-sm font-medium" />
      ) : null}
    </li>
  )
}
