"use client"

import * as React from "react"
import { useLiveQuery } from "dexie-react-hooks"
import { ArrowLeftRight, CalendarClock, CopyPlus, Plus, Repeat, Search } from "lucide-react"
import { toast } from "sonner"
import { db } from "@/db/database"
import type { Transaction } from "@/db/types"
import { EmptyState, Money, MonthSwitcher, PageHeader, Pill, Segmented } from "@/components/common/page"
import { Field, NativeSelect } from "@/components/common/fields"
import { Sheet } from "@/components/common/sheet"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { currentMonth, formatMonthLong, monthRange, parseISODate, todayISO } from "@/lib/dates"
import { normalizeText } from "@/lib/utils"
import { useAccounts, useCards, useCategories, useCategoryMap, useEntityName, useQueryFlag } from "@/features/shared/hooks"
import { TransactionForm } from "@/features/transactions/components/transaction-form"
import { CategoryDot } from "@/features/transactions/components/category-icon"
import { monthTotals } from "@/features/transactions/logic"
import { replicateMonth, setStatus } from "@/features/transactions/repo"
import { PF_ENTITY_ID } from "@/db/types"

const weekday = (d: string) => {
  const { y, m, d: day } = parseISODate(d)
  return new Date(y, m - 1, day).toLocaleDateString("pt-BR", { weekday: "long", day: "2-digit", month: "long" })
}

function MovimentacoesContent() {
  const [month, setMonth] = React.useState(currentMonth())
  const [type, setType] = React.useState<"all" | "income" | "expense" | "transfer">("all")
  const [categoryId, setCategoryId] = React.useState("")
  const [source, setSource] = React.useState("")
  const [query, setQuery] = React.useState("")
  const [formOpen, setFormOpen] = React.useState(false)
  const [editing, setEditing] = React.useState<Transaction | null>(null)
  const [replicateOpen, setReplicateOpen] = React.useState(false)
  const [novo, clearNovo] = useQueryFlag("novo")

  React.useEffect(() => {
    if (novo) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- consome o atalho ?novo=1 da URL
      setEditing(null)
      setFormOpen(true)
      clearNovo()
    }
  }, [novo, clearNovo])

  const { start, end } = monthRange(month)
  const txs = useLiveQuery(() => db.transactions.where("date").between(start, end, true, true).toArray(), [start, end])
  const catMap = useCategoryMap()
  const categories = useCategories()
  const accounts = useAccounts(true)
  const cards = useCards(true)
  const entityName = useEntityName()
  const accName = React.useMemo(() => new Map(accounts.map((a) => [a.id, a.name])), [accounts])
  const cardName = React.useMemo(() => new Map(cards.map((c) => [c.id, c.name])), [cards])

  const filtered = React.useMemo(() => {
    const terms = normalizeText(query).split(/\s+/).filter(Boolean)
    return (txs ?? [])
      .filter((t) => !t.archivedAt)
      .filter((t) => type === "all" || t.type === type)
      .filter((t) => !categoryId || t.categoryId === categoryId)
      .filter((t) => {
        if (!source) return true
        const [kind, id] = source.split(":")
        return kind === "card" ? t.cardId === id : t.accountId === id || t.toAccountId === id
      })
      .filter((t) => terms.every((term) => normalizeText(`${t.description} ${t.notes ?? ""}`).includes(term)))
      .sort((a, b) => (a.date === b.date ? b.createdAt.localeCompare(a.createdAt) : a.date < b.date ? 1 : -1))
  }, [txs, type, categoryId, source, query])

  const totals = monthTotals(filtered, month)
  const groups = React.useMemo(() => {
    const m = new Map<string, Transaction[]>()
    for (const t of filtered) m.set(t.date, [...(m.get(t.date) ?? []), t])
    return [...m.entries()]
  }, [filtered])

  const today = todayISO()

  const open = (t: Transaction | null) => {
    setEditing(t)
    setFormOpen(true)
  }

  return (
    <>
      <PageHeader
        title="Movimentações"
        description="Receitas, despesas e transferências do mês."
        actions={
          <>
            <Button variant="outline" onClick={() => setReplicateOpen(true)}>
              <CopyPlus /> Repetir mês
            </Button>
            <Button onClick={() => open(null)}>
              <Plus /> Novo lançamento
            </Button>
          </>
        }
      />

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <MonthSwitcher value={month} onChange={setMonth} />
        <div className="grid grid-cols-3 gap-2 text-sm lg:flex lg:gap-6">
          <div>
            <div className="text-xs text-muted-foreground">Receitas</div>
            <Money cents={totals.income} tone="income" className="font-semibold" />
          </div>
          <div>
            <div className="text-xs text-muted-foreground">Despesas</div>
            <Money cents={totals.expense} tone="expense" className="font-semibold" />
          </div>
          <div>
            <div className="text-xs text-muted-foreground">Resultado</div>
            <Money cents={totals.balance} tone="auto" className="font-semibold" />
          </div>
        </div>
      </div>

      <div className="space-y-3">
        <Segmented
          value={type}
          onChange={setType}
          className="w-full sm:w-auto"
          options={[
            { value: "all", label: "Tudo" },
            { value: "expense", label: "Despesas" },
            { value: "income", label: "Receitas" },
            { value: "transfer", label: "Transf." },
          ]}
        />
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input className="pl-9" placeholder="Buscar descrição" value={query} onChange={(e) => setQuery(e.target.value)} />
          </div>
          <NativeSelect value={categoryId} onChange={(e) => setCategoryId(e.target.value)} aria-label="Categoria">
            <option value="">Todas as categorias</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </NativeSelect>
          <NativeSelect value={source} onChange={(e) => setSource(e.target.value)} aria-label="Conta ou cartão">
            <option value="">Todas as contas e cartões</option>
            {accounts.map((a) => (
              <option key={a.id} value={`acc:${a.id}`}>
                {a.name}
              </option>
            ))}
            {cards.map((c) => (
              <option key={c.id} value={`card:${c.id}`}>
                Cartão {c.name}
              </option>
            ))}
          </NativeSelect>
        </div>
      </div>

      {txs === undefined ? null : filtered.length === 0 ? (
        <EmptyState
          icon={ArrowLeftRight}
          title={(txs?.length ?? 0) === 0 ? `Nenhum lançamento em ${formatMonthLong(month)}` : "Nada encontrado com esses filtros"}
          description="Registre receitas e despesas para acompanhar seu mês. Contas fixas podem ser cadastradas como recorrentes."
          action={
            <Button onClick={() => open(null)}>
              <Plus /> Novo lançamento
            </Button>
          }
        />
      ) : (
        <div className="space-y-5">
          {groups.map(([date, items]) => {
            const dayTotal = items.reduce((acc, t) => acc + (t.type === "income" ? t.amountCents : t.type === "expense" ? -t.amountCents : 0), 0)
            return (
              <section key={date}>
                <div className="mb-1.5 flex items-baseline justify-between px-1">
                  <h2 className="text-xs font-medium text-muted-foreground first-letter:uppercase">
                    {date === today ? "Hoje · " : ""}
                    {weekday(date)}
                  </h2>
                  <Money cents={dayTotal} tone="auto" signed className="text-xs text-muted-foreground" />
                </div>
                <ul className="divide-y overflow-hidden rounded-2xl border bg-card">
                  {items.map((t) => {
                    const cat = t.categoryId ? catMap.get(t.categoryId) : undefined
                    const where =
                      t.type === "transfer"
                        ? `${accName.get(t.accountId ?? "") ?? "?"} → ${accName.get(t.toAccountId ?? "") ?? "?"}`
                        : t.cardId
                          ? `Cartão ${cardName.get(t.cardId) ?? ""}`
                          : t.accountId
                            ? accName.get(t.accountId)
                            : undefined
                    return (
                      <li key={t.id}>
                        <div className="flex items-center gap-3 px-3 py-2.5 md:px-4">
                          <button className="flex min-w-0 flex-1 items-center gap-3 text-left" onClick={() => open(t)}>
                            <CategoryDot category={cat} type={t.type} />
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5">
                                <span className="truncate text-sm font-medium">{t.description}</span>
                                {t.recurrenceId && <Repeat className="size-3.5 shrink-0 text-muted-foreground" aria-label="Recorrente" />}
                              </div>
                              <div className="truncate text-xs text-muted-foreground">
                                {[t.type === "transfer" ? "Transferência" : (cat?.name ?? "Sem categoria"), where, t.entityId !== PF_ENTITY_ID ? entityName(t.entityId) : null]
                                  .filter(Boolean)
                                  .join(" · ")}
                              </div>
                            </div>
                          </button>
                          <div className="flex flex-col items-end gap-1">
                            <Money
                              cents={t.amountCents}
                              tone={t.type === "income" ? "income" : t.type === "expense" ? "expense" : "neutral"}
                              signed={t.type !== "transfer"}
                              className="text-sm font-semibold"
                            />
                            {t.status === "planned" ? (
                              <button
                                onClick={async () => {
                                  await setStatus(t.id, "paid")
                                  toast.success(t.type === "income" ? "Marcado como recebido." : "Marcado como pago.")
                                }}
                                title="Marcar como pago"
                              >
                                <Pill tone={t.date < today ? "warning" : "info"}>
                                  <CalendarClock className="size-3" /> {t.date < today ? "Atrasado" : "Previsto"}
                                </Pill>
                              </button>
                            ) : t.installmentN ? (
                              <Pill>
                                {t.installmentN}/{t.installmentTotal}
                              </Pill>
                            ) : null}
                          </div>
                        </div>
                      </li>
                    )
                  })}
                </ul>
              </section>
            )
          })}
        </div>
      )}

      <TransactionForm open={formOpen} onOpenChange={setFormOpen} editing={editing} />
      <ReplicateMonthSheet open={replicateOpen} onOpenChange={setReplicateOpen} month={month} />
    </>
  )
}

function ReplicateMonthSheet({ open, onOpenChange, month }: { open: boolean; onOpenChange: (o: boolean) => void; month: string }) {
  const [type, setType] = React.useState<"all" | "income" | "expense">("expense")
  const [months, setMonths] = React.useState(1)
  const [busy, setBusy] = React.useState(false)

  const run = async () => {
    setBusy(true)
    try {
      const n = await replicateMonth(month, type, months)
      toast.success(n ? `${n} lançamentos criados como previstos.` : "Não há lançamentos para repetir neste mês.")
      onOpenChange(false)
    } catch {
      toast.error("Não foi possível repetir os lançamentos.")
    } finally {
      setBusy(false)
    }
  }

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title="Repetir lançamentos do mês"
      description={`Copia os lançamentos de ${formatMonthLong(month)} para os meses seguintes, como previstos. Para contas fixas, prefira lançamentos recorrentes.`}
      size="sm"
      footer={
        <>
          <Button variant="outline" size="lg" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button size="lg" onClick={run} disabled={busy}>
            Repetir
          </Button>
        </>
      }
    >
      <div className="space-y-4 pt-1">
        <Field label="O que repetir">
          <Segmented
            value={type}
            onChange={setType}
            options={[
              { value: "expense", label: "Despesas" },
              { value: "income", label: "Receitas" },
              { value: "all", label: "Tudo" },
            ]}
          />
        </Field>
        <Field label="Para quantos meses">
          <NativeSelect value={months} onChange={(e) => setMonths(Number(e.target.value))}>
            {[1, 2, 3, 6, 12].map((n) => (
              <option key={n} value={n}>
                {n} {n === 1 ? "mês" : "meses"}
              </option>
            ))}
          </NativeSelect>
        </Field>
      </div>
    </Sheet>
  )
}

export default function MovimentacoesPage() {
  return (
    <React.Suspense fallback={null}>
      <MovimentacoesContent />
    </React.Suspense>
  )
}
