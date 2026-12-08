"use client"

import { Check, Clock, AlertTriangle } from "lucide-react"
import { formatMonthShort } from "@/lib/dates"
import { cn } from "@/lib/utils"
import type { DasMonth } from "../logic"

const STATE = {
  pago: { label: "Pago", icon: Check, cls: "bg-income-soft text-income" },
  pendente: { label: "Pendente", icon: Clock, cls: "bg-muted text-muted-foreground" },
  atrasado: { label: "Atrasado", icon: AlertTriangle, cls: "bg-expense-soft text-expense" },
} as const

export function DasGrid({ months }: { months: DasMonth[] }) {
  if (months.length === 0) return <p className="text-sm text-muted-foreground">Sem competências para exibir.</p>
  return (
    <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-6">
      {months.map((m) => {
        const s = STATE[m.state]
        const Icon = s.icon
        return (
          <li key={m.competence} className={cn("rounded-xl px-3 py-2", s.cls)} title={`Vence em ${m.dueDate.split("-").reverse().join("/")}`}>
            <p className="text-[11px] font-medium capitalize opacity-80">{formatMonthShort(m.competence)}</p>
            <p className="mt-0.5 flex items-center gap-1 text-sm font-semibold">
              <Icon className="size-3.5" strokeWidth={2} />
              {s.label}
            </p>
          </li>
        )
      })}
    </ul>
  )
}
