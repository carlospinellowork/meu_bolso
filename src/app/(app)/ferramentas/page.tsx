"use client"

import * as React from "react"
import { useLiveQuery } from "dexie-react-hooks"
import { Coins, Landmark } from "lucide-react"
import { db } from "@/db/database"
import type { Goal } from "@/db/types"
import { PageHeader, Panel, ProgressBar } from "@/components/common/page"
import { Field, FormGrid, MoneyInput } from "@/components/common/fields"
import { Input } from "@/components/ui/input"
import { formatMoney, type Cents } from "@/lib/money"

/** Rendimento mensal líquido aproximado do CDI (IR médio de ~17,5%, como no app original). */
function monthlyNetRate(cdiAnnualPct: number, irPct: number): number {
  return (Math.pow(1 + cdiAnnualPct / 100, 1 / 12) - 1) * (1 - irPct / 100)
}

export default function FerramentasPage() {
  const goals = useLiveQuery(() => db.goals.toArray(), [], [] as Goal[])
  const saved = goals.filter((g) => !g.archivedAt).reduce((a, g) => a + g.currentCents, 0)

  const [desired, setDesired] = React.useState<Cents | null>(141200)
  const [cdi, setCdi] = React.useState("10.5")
  const [ir, setIr] = React.useState("17.5")

  const rate = monthlyNetRate(Number(cdi.replace(",", ".")) || 0, Number(ir.replace(",", ".")) || 0)
  const needed = rate > 0 && desired ? Math.round(desired / rate) : 0

  const [monthly, setMonthly] = React.useState<Cents | null>(50000)
  const [years, setYears] = React.useState("5")
  const n = Math.max(0, Math.round((Number(years.replace(",", ".")) || 0) * 12))
  const future = rate > 0 ? Math.round((monthly ?? 0) * ((Math.pow(1 + rate, n) - 1) / rate)) : (monthly ?? 0) * n
  const invested = (monthly ?? 0) * n

  return (
    <>
      <PageHeader title="Ferramentas" description="Simulações rápidas. Valores aproximados, apenas para planejamento." />

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel
          title={
            <span className="flex items-center gap-2">
              <Coins className="size-4 text-primary" /> Renda com CDI
            </span>
          }
          description="Quanto guardar para receber uma renda mensal só com o rendimento."
        >
          <div className="space-y-4">
            <Field label="Renda mensal desejada">
              <MoneyInput value={desired} onChange={setDesired} />
            </Field>
            <FormGrid>
              <Field label="CDI (% ao ano)">
                <Input inputMode="decimal" value={cdi} onChange={(e) => setCdi(e.target.value)} />
              </Field>
              <Field label="IR estimado (%)" hint="15% a 22,5% conforme o prazo">
                <Input inputMode="decimal" value={ir} onChange={(e) => setIr(e.target.value)} />
              </Field>
            </FormGrid>
            <div className="space-y-2 rounded-xl bg-muted/50 p-4">
              <div className="flex items-baseline justify-between">
                <span className="text-sm text-muted-foreground">Montante necessário</span>
                <span className="text-xl font-semibold tabular">{formatMoney(needed)}</span>
              </div>
              <div className="flex items-baseline justify-between text-sm">
                <span className="text-muted-foreground">Guardado nas metas</span>
                <span className="tabular">{formatMoney(saved)}</span>
              </div>
              <div className="flex items-baseline justify-between text-sm">
                <span className="text-muted-foreground">Falta</span>
                <span className="font-medium tabular">{formatMoney(Math.max(0, needed - saved))}</span>
              </div>
              <ProgressBar value={saved} max={Math.max(needed, 1)} />
              <p className="text-xs text-muted-foreground">Rendimento líquido estimado: {(rate * 100).toFixed(3).replace(".", ",")}% ao mês.</p>
            </div>
          </div>
        </Panel>

        <Panel
          title={
            <span className="flex items-center gap-2">
              <Landmark className="size-4 text-primary" /> Aportes mensais
            </span>
          }
          description="Quanto você acumula investindo todo mês, usando a mesma taxa líquida."
        >
          <div className="space-y-4">
            <FormGrid>
              <Field label="Aporte mensal">
                <MoneyInput value={monthly} onChange={setMonthly} />
              </Field>
              <Field label="Prazo (anos)">
                <Input inputMode="decimal" value={years} onChange={(e) => setYears(e.target.value)} />
              </Field>
            </FormGrid>
            <div className="space-y-2 rounded-xl bg-muted/50 p-4">
              <div className="flex items-baseline justify-between">
                <span className="text-sm text-muted-foreground">Valor acumulado</span>
                <span className="text-xl font-semibold tabular">{formatMoney(future)}</span>
              </div>
              <div className="flex items-baseline justify-between text-sm">
                <span className="text-muted-foreground">Total investido</span>
                <span className="tabular">{formatMoney(invested)}</span>
              </div>
              <div className="flex items-baseline justify-between text-sm">
                <span className="text-muted-foreground">Rendimento</span>
                <span className="font-medium text-income tabular">{formatMoney(Math.max(0, future - invested))}</span>
              </div>
            </div>
          </div>
        </Panel>
      </div>
    </>
  )
}
