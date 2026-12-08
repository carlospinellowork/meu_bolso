"use client"

import * as React from "react"
import Link from "next/link"
import { useLiveQuery } from "dexie-react-hooks"
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
import {
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  CalendarClock,
  Plus,
  ShieldCheck,
  Sparkles,
  Wallet,
} from "lucide-react"
import { db } from "@/db/database"
import { PF_ENTITY_ID, type Account, type CardStatement, type Goal, type Transaction } from "@/db/types"
import { Money, PageHeader, Panel, Pill, Stat } from "@/components/common/page"
import { buttonVariants } from "@/components/ui/button"
import { addMonthsYM, currentMonth, diffDays, formatDateShort, formatMonthLong, formatMonthShort, formatRelativeDays, monthRange, todayISO } from "@/lib/dates"
import { formatMoney, formatMoneyCompact } from "@/lib/money"
import { OBLIGATION_KIND_LABEL } from "@/db/catalog"
import { useCategories, useCategoryMap } from "@/features/shared/hooks"
import { summarize, lastMonthsSeries } from "@/features/dashboard/logic"
import { AllocationsPanel } from "@/features/dashboard/components/allocations-panel"
import { CategoryDot } from "@/features/transactions/components/category-icon"
import { accountBalance } from "@/features/transactions/logic"
import { useUpcomingObligations } from "@/features/obligations/hooks"

function greeting() {
  const h = new Date().getHours()
  return h < 12 ? "Bom dia" : h < 18 ? "Boa tarde" : "Boa noite"
}

export default function HomePage() {
  const month = currentMonth()
  const today = todayISO()
  const { start } = monthRange(addMonthsYM(month, -5))
  const { end } = monthRange(addMonthsYM(month, 1))

  const txs = useLiveQuery(() => db.transactions.where("date").between(start, end, true, true).toArray(), [start, end])
  const allocations = useLiveQuery(() => db.allocations.where("month").equals(month).toArray(), [month], [])
  const goals = useLiveQuery(() => db.goals.toArray(), [], [] as Goal[])
  const accounts = useLiveQuery(() => db.accounts.toArray(), [], [] as Account[])
  const allTxsForBalance = useLiveQuery(
    async () => ((await db.accounts.count()) ? db.transactions.toArray() : []),
    [],
    [] as Transaction[],
  )
  const statements = useLiveQuery(() => db.cardStatements.toArray(), [], [] as CardStatement[])
  const catMap = useCategoryMap()
  const incomeCats = useCategories("income")
  const obligations = useUpcomingObligations(14)

  const pfTxs = React.useMemo(() => (txs ?? []).filter((t) => t.entityId === PF_ENTITY_ID), [txs])
  const salaryIds = React.useMemo(
    () => incomeCats.filter((c) => c.systemKey === "salary" || c.systemKey === "pro_labore").map((c) => c.id),
    [incomeCats],
  )
  const allocated = allocations.reduce((a, x) => a + x.amountCents, 0)
  const s = summarize(pfTxs, month, allocated, salaryIds, today)
  const reserve = goals.find((g) => g.systemKey === "reserve" && !g.archivedAt)
  const series = lastMonthsSeries(pfTxs, month, 6).map((p) => ({
    name: formatMonthShort(p.month),
    Receitas: p.income / 100,
    Despesas: p.expense / 100,
  }))
  const activeAccounts = accounts.filter((a) => !a.archivedAt)
  const totalBalance = activeAccounts.reduce((acc, a) => acc + accountBalance(a, allTxsForBalance, statements), 0)

  const recent = [...(txs ?? [])]
    .filter((t) => t.date <= today && !t.archivedAt)
    .sort((a, b) => (a.date === b.date ? b.createdAt.localeCompare(a.createdAt) : a.date < b.date ? 1 : -1))
    .slice(0, 6)
  const upcomingTx = [...(txs ?? [])]
    .filter((t) => t.status === "planned" && !t.archivedAt && t.type === "expense" && diffDays(today, t.date) <= 7)
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, 6)

  if (txs === undefined) return null
  const empty = (txs?.length ?? 0) === 0

  return (
    <>
      <PageHeader
        title={greeting()}
        description={`Resumo de ${formatMonthLong(month)}`}
        actions={
          <Link href="/movimentacoes/?novo=1" className={buttonVariants({ })}>
            <Plus /> Novo lançamento
          </Link>
        }
      />

      {empty && (
        <Panel>
          <div className="flex flex-col gap-4 md:flex-row md:items-center">
            <div className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-accent text-accent-foreground">
              <Sparkles className="size-6" strokeWidth={1.75} />
            </div>
            <div className="flex-1 space-y-1">
              <p className="font-medium">Bem-vindo ao Meu Bolso</p>
              <p className="text-sm text-muted-foreground">
                Tudo fica guardado só neste aparelho. Comece registrando seu salário e as contas fixas do mês, cadastre suas contas
                bancárias e seu MEI. Se você tem um backup, restaure em Ajustes.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link href="/ajustes/backup/" className={buttonVariants({ variant: "outline" })}>
                Restaurar backup
              </Link>
              <Link href="/empresa/" className={buttonVariants({ variant: "outline" })}>
                Cadastrar MEI
              </Link>
            </div>
          </div>
        </Panel>
      )}

      {/* Saldo em destaque + gasto diário seguro */}
      <div className="grid gap-3 lg:grid-cols-3">
        <section className="relative overflow-hidden rounded-[28px] bg-hero p-6 text-hero-foreground lg:col-span-2">
          {/* formas decorativas discretas */}
          <div aria-hidden className="pointer-events-none absolute -top-24 -right-16 size-64 rounded-full bg-primary/40 blur-3xl" />
          <div aria-hidden className="pointer-events-none absolute -bottom-20 right-24 size-40 rounded-full bg-highlight/15 blur-2xl" />
          <div className="relative flex items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 text-sm text-hero-foreground/70">
                <span className="size-2 rounded-full bg-highlight" /> Saldo projetado
              </div>
              <div className="mt-2 text-[2.4rem] leading-none font-semibold tracking-[-0.03em] tabular md:text-5xl">{formatMoney(s.projected)}</div>
              <div className="mt-2 text-xs text-hero-foreground/60">
                Receitas do mês − despesas do mês − despesas de {formatMonthShort(addMonthsYM(month, 1))}
              </div>
            </div>
            <span className="flex size-10 items-center justify-center rounded-full bg-white/10">
              <Wallet className="size-5" strokeWidth={1.75} />
            </span>
          </div>
          <div className="relative mt-6 grid grid-cols-3 gap-2">
            {[
              { label: "Receitas", value: s.income, icon: ArrowDownLeft },
              { label: "Despesas", value: s.expense, icon: ArrowUpRight },
              { label: "Próx. mês", value: s.nextMonthExpense, icon: CalendarClock },
            ].map((x) => (
              <div key={x.label} className="rounded-2xl bg-white/[0.07] px-3 py-2.5">
                <div className="flex items-center gap-1 text-[11px] text-hero-foreground/65">
                  <x.icon className="size-3.5" /> {x.label}
                </div>
                <div className="mt-0.5 truncate text-sm font-semibold tabular md:text-base">{formatMoney(x.value)}</div>
              </div>
            ))}
          </div>
        </section>

        <section className="flex flex-col justify-between rounded-[28px] bg-highlight p-6 text-highlight-foreground">
          <div>
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium opacity-75">Gasto diário seguro</span>
              <span className="rounded-full bg-black/10 px-2.5 py-1 text-[11px] font-semibold">{s.daysToPayday} dias</span>
            </div>
            <div className="mt-3 text-[2.4rem] leading-none font-semibold tracking-[-0.03em] tabular">{formatMoney(s.safeDaily)}</div>
            <div className="mt-1 text-sm opacity-70">por dia até {formatDateShort(s.nextPayday)}</div>
          </div>
          <p className="mt-4 text-xs opacity-70">
            Saldo livre de <strong className="opacity-100">{formatMoney(s.free)}</strong> dividido pelos dias até o próximo salário.
          </p>
        </section>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Resultado do mês" value={<Money cents={s.monthBalance} tone="auto" />} />
        <Stat
          label="Reserva guardada"
          icon={ShieldCheck}
          tone="primary"
          value={formatMoney(reserve?.currentCents ?? 0)}
          hint={reserve ? `${Math.round((reserve.currentCents / Math.max(1, reserve.targetCents)) * 100)}% da meta` : <Link className="text-primary" href="/metas/">Criar reserva</Link>}
        />
        <Stat
          label="Saldo em contas"
          value={activeAccounts.length ? formatMoney(totalBalance) : "—"}
          hint={activeAccounts.length ? `${activeAccounts.length} conta(s)` : <Link className="text-primary" href="/contas/">Cadastrar contas</Link>}
        />
        <Stat label="Alocado no mês" value={formatMoney(s.allocated)} hint={`${Math.round(s.allocatedPct)}% do projetado`} />
      </div>

      <div className="grid gap-4 lg:grid-cols-5">
        <Panel
          className="lg:col-span-3"
          title="Próximos dias"
          description="Obrigações e contas previstas"
          action={
            <Link href="/agenda/" className="flex items-center gap-1 text-xs font-medium text-primary">
              Agenda <ArrowRight className="size-3.5" />
            </Link>
          }
        >
          {obligations.length === 0 && upcomingTx.length === 0 ? (
            <div className="flex items-center gap-3 py-4 text-sm text-muted-foreground">
              <CalendarClock className="size-5" strokeWidth={1.75} /> Nada vencendo nos próximos dias.
            </div>
          ) : (
            <ul className="space-y-1.5">
              {obligations.slice(0, 5).map((o) => {
                const d = diffDays(today, o.dueDate)
                return (
                  <li key={o.id}>
                    <Link href="/agenda/" className="flex items-center gap-3 rounded-xl px-2 py-2 hover:bg-muted">
                      <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-warning-soft text-warning">
                        <CalendarClock className="size-4" strokeWidth={1.75} />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium">{o.title}</span>
                        <span className="text-xs text-muted-foreground">
                          {OBLIGATION_KIND_LABEL[o.kind]} · {formatDateShort(o.dueDate)}
                        </span>
                      </span>
                      <Pill tone={d < 0 ? "expense" : d <= 3 ? "warning" : "neutral"}>{formatRelativeDays(d)}</Pill>
                    </Link>
                  </li>
                )
              })}
              {upcomingTx.map((t) => {
                const d = diffDays(today, t.date)
                return (
                  <li key={t.id}>
                    <Link href="/movimentacoes/" className="flex items-center gap-3 rounded-xl px-2 py-2 hover:bg-muted">
                      <CategoryDot category={t.categoryId ? catMap.get(t.categoryId) : undefined} type={t.type} className="size-9" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium">{t.description}</span>
                        <span className="text-xs text-muted-foreground">Conta prevista · {formatDateShort(t.date)}</span>
                      </span>
                      <span className="flex flex-col items-end gap-0.5">
                        <Money cents={t.amountCents} className="text-sm font-medium" />
                        <Pill tone={d < 0 ? "expense" : d <= 3 ? "warning" : "neutral"}>{formatRelativeDays(d)}</Pill>
                      </span>
                    </Link>
                  </li>
                )
              })}
            </ul>
          )}
        </Panel>

        <div className="lg:col-span-2">
          <AllocationsPanel month={month} projected={s.projected} />
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-5">
        <Panel className="lg:col-span-3" title="Evolução mensal" description="Receitas e despesas da pessoa física, últimos 6 meses">
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={series} barGap={4} margin={{ left: 0, right: 4, top: 8 }}>
                <CartesianGrid vertical={false} stroke="var(--border)" />
                <XAxis dataKey="name" tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "var(--muted-foreground)" }} />
                <YAxis
                  tickLine={false}
                  axisLine={false}
                  width={64}
                  tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                  tickFormatter={(v: number) => formatMoneyCompact(v * 100)}
                />
                <Tooltip
                  cursor={{ fill: "var(--muted)" }}
                  contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 12, fontSize: 12 }}
                  formatter={(v) => formatMoney(Math.round(Number(v) * 100))}
                />
                <Bar dataKey="Receitas" fill="var(--chart-1)" radius={[8, 8, 8, 8]} maxBarSize={22} />
                <Bar dataKey="Despesas" fill="var(--chart-2)" radius={[8, 8, 8, 8]} maxBarSize={22} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Panel>

        <Panel
          className="lg:col-span-2"
          title="Últimas atividades"
          action={
            <Link href="/movimentacoes/" className="flex items-center gap-1 text-xs font-medium text-primary">
              Ver tudo <ArrowRight className="size-3.5" />
            </Link>
          }
        >
          {recent.length === 0 ? (
            <p className="py-4 text-sm text-muted-foreground">Nenhum lançamento ainda.</p>
          ) : (
            <ul className="space-y-1">
              {recent.map((t) => (
                <li key={t.id} className="flex items-center gap-3 py-1.5">
                  <CategoryDot category={t.categoryId ? catMap.get(t.categoryId) : undefined} type={t.type} className="size-9" />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium">{t.description}</div>
                    <div className="text-xs text-muted-foreground">{formatDateShort(t.date)}</div>
                  </div>
                  <Money
                    cents={t.amountCents}
                    tone={t.type === "income" ? "income" : t.type === "expense" ? "expense" : "neutral"}
                    signed={t.type !== "transfer"}
                    className="text-sm font-medium"
                  />
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </>
  )
}
