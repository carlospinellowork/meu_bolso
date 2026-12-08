"use client"

import * as React from "react"
import { useLiveQuery } from "dexie-react-hooks"
import { BarChart3 } from "lucide-react"
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
import { db } from "@/db/database"
import { PF_ENTITY_ID, type Transaction } from "@/db/types"
import { EmptyState, Money, PageHeader, Panel, Segmented, Stat } from "@/components/common/page"
import { NativeSelect } from "@/components/common/fields"
import { addMonthsYM, currentMonth, formatMonthShort, monthOf, monthRange } from "@/lib/dates"
import { formatMoney, formatMoneyCompact, type Cents } from "@/lib/money"
import { useCategoryMap, useCompanies } from "@/features/shared/hooks"
import { lastMonthsSeries } from "@/features/dashboard/logic"

export default function RelatoriosPage() {
  const [range, setRange] = React.useState<"6" | "12" | "24">("12")
  const [entity, setEntity] = React.useState<string>(PF_ENTITY_ID)
  const companies = useCompanies()
  const catMap = useCategoryMap()
  const months = Number(range)
  const end = currentMonth()
  const startMonth = addMonthsYM(end, -(months - 1))

  const txs = useLiveQuery(
    () =>
      db.transactions
        .where("date")
        .between(monthRange(startMonth).start, monthRange(end).end, true, true)
        .filter((t) => !t.archivedAt && t.entityId === entity)
        .toArray(),
    [startMonth, end, entity],
  )

  const data = React.useMemo(() => {
    const list: Transaction[] = txs ?? []
    const series = lastMonthsSeries(list, end, months)
    let income = 0
    let expense = 0
    const byCat = new Map<string, Cents>()
    const byIncomeCat = new Map<string, Cents>()
    for (const t of list) {
      if (t.type === "income") {
        income += t.amountCents
        byIncomeCat.set(t.categoryId ?? "", (byIncomeCat.get(t.categoryId ?? "") ?? 0) + t.amountCents)
      } else if (t.type === "expense") {
        expense += t.amountCents
        byCat.set(t.categoryId ?? "", (byCat.get(t.categoryId ?? "") ?? 0) + t.amountCents)
      }
    }
    const withActivity = new Set(list.map((t) => monthOf(t.date))).size || 1
    return {
      series: series.map((p) => ({
        name: formatMonthShort(p.month),
        Receitas: p.income / 100,
        Despesas: p.expense / 100,
      })),
      income,
      expense,
      avgIncome: Math.round(income / withActivity),
      avgExpense: Math.round(expense / withActivity),
      savingsRate: income > 0 ? Math.round(((income - expense) / income) * 100) : null,
      byCat: [...byCat.entries()].sort((a, b) => b[1] - a[1]),
      byIncomeCat: [...byIncomeCat.entries()].sort((a, b) => b[1] - a[1]),
    }
  }, [txs, end, months])

  const tooltipStyle = { background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 12, fontSize: 12 }

  return (
    <>
      <PageHeader title="Relatórios" description="Como seu dinheiro se moveu ao longo do tempo." />

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <Segmented
          value={range}
          onChange={setRange}
          options={[
            { value: "6", label: "6 meses" },
            { value: "12", label: "12 meses" },
            { value: "24", label: "24 meses" },
          ]}
        />
        {companies.length > 0 && (
          <div className="sm:w-64">
            <NativeSelect value={entity} onChange={(e) => setEntity(e.target.value)} aria-label="Titular">
              <option value={PF_ENTITY_ID}>Pessoa física</option>
              {companies.map((c) => (
                <option key={c.id} value={c.entityId}>
                  {c.nomeFantasia || c.razaoSocial}
                </option>
              ))}
            </NativeSelect>
          </div>
        )}
      </div>

      {txs && txs.length === 0 ? (
        <EmptyState icon={BarChart3} title="Sem dados no período" description="Os relatórios aparecem conforme você registra movimentações." />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <Stat label="Receitas no período" value={<Money cents={data.income} tone="income" />} hint={`Média ${formatMoney(data.avgIncome)}/mês`} />
            <Stat label="Despesas no período" value={<Money cents={data.expense} tone="expense" />} hint={`Média ${formatMoney(data.avgExpense)}/mês`} />
            <Stat label="Resultado" value={<Money cents={data.income - data.expense} tone="auto" />} />
            <Stat label="Taxa de poupança" value={data.savingsRate === null ? "—" : `${data.savingsRate}%`} hint="Quanto da receita sobrou" />
          </div>

          <Panel title="Receitas x despesas" description="Por mês">
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data.series} margin={{ left: 0, right: 4, top: 8 }}>
                  <defs>
                    <linearGradient id="gInc" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="var(--chart-1)" stopOpacity={0.25} />
                      <stop offset="100%" stopColor="var(--chart-1)" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="gExp" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="var(--chart-2)" stopOpacity={0.2} />
                      <stop offset="100%" stopColor="var(--chart-2)" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid vertical={false} stroke="var(--border)" />
                  <XAxis dataKey="name" tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "var(--muted-foreground)" }} />
                  <YAxis tickLine={false} axisLine={false} width={64} tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} tickFormatter={(v: number) => formatMoneyCompact(v * 100)} />
                  <Tooltip contentStyle={tooltipStyle} formatter={(v) => formatMoney(Math.round(Number(v) * 100))} />
                  <Area type="monotone" dataKey="Receitas" stroke="var(--chart-1)" strokeWidth={2} fill="url(#gInc)" />
                  <Area type="monotone" dataKey="Despesas" stroke="var(--chart-2)" strokeWidth={2} fill="url(#gExp)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </Panel>

          <div className="grid gap-4 lg:grid-cols-2">
            <CategoryBreakdown title="Despesas por categoria" rows={data.byCat} total={data.expense} catMap={catMap} />
            <CategoryBreakdown title="Receitas por categoria" rows={data.byIncomeCat} total={data.income} catMap={catMap} />
          </div>
        </>
      )}
    </>
  )
}

function CategoryBreakdown({
  title,
  rows,
  total,
  catMap,
}: {
  title: string
  rows: [string, Cents][]
  total: Cents
  catMap: Map<string, { name: string; color: string }>
}) {
  return (
    <Panel title={title}>
      {rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">Sem lançamentos.</p>
      ) : (
        <ul className="space-y-3">
          {rows.slice(0, 10).map(([id, value]) => {
            const c = catMap.get(id)
            const pct = total ? (value / total) * 100 : 0
            return (
              <li key={id || "none"} className="space-y-1">
                <div className="flex items-baseline justify-between gap-2 text-sm">
                  <span className="flex min-w-0 items-center gap-2">
                    <span className="size-2.5 shrink-0 rounded-full" style={{ background: c?.color ?? "var(--muted-foreground)" }} />
                    <span className="truncate">{c?.name ?? "Sem categoria"}</span>
                  </span>
                  <span className="tabular">
                    {formatMoney(value)} <span className="text-xs text-muted-foreground">· {pct.toFixed(0)}%</span>
                  </span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                  <div className="h-full rounded-full" style={{ width: `${pct}%`, background: c?.color ?? "var(--muted-foreground)" }} />
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </Panel>
  )
}
