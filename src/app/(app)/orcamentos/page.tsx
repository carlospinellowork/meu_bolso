"use client"

import * as React from "react"
import { useLiveQuery } from "dexie-react-hooks"
import { CopyPlus, PiggyBank } from "lucide-react"
import { toast } from "sonner"
import { db } from "@/db/database"
import { buildRecord, createRecord, updateRecord } from "@/db/repo"
import type { Budget, Category } from "@/db/types"
import { EmptyState, Money, MonthSwitcher, PageHeader, Panel, ProgressBar, Stat } from "@/components/common/page"
import { Field, MoneyInput } from "@/components/common/fields"
import { Sheet } from "@/components/common/sheet"
import { Button } from "@/components/ui/button"
import { addMonthsYM, currentMonth, formatMonthLong, monthRange } from "@/lib/dates"
import { formatMoney, type Cents } from "@/lib/money"
import { useCategories } from "@/features/shared/hooks"
import { CategoryDot } from "@/features/transactions/components/category-icon"

export default function OrcamentosPage() {
  const [month, setMonth] = React.useState(currentMonth())
  const [editing, setEditing] = React.useState<Category | null>(null)
  const [limit, setLimit] = React.useState<Cents | null>(null)
  const categories = useCategories("expense")
  const { start, end } = monthRange(month)

  const budgets = useLiveQuery(() => db.budgets.where("month").equals(month).toArray(), [month], [] as Budget[])
  const spentByCat = useLiveQuery(
    async () => {
      const txs = await db.transactions.where("date").between(start, end, true, true).toArray()
      const m = new Map<string, Cents>()
      for (const t of txs) {
        if (t.archivedAt || t.type !== "expense" || !t.categoryId) continue
        m.set(t.categoryId, (m.get(t.categoryId) ?? 0) + t.amountCents)
      }
      return m
    },
    [start, end],
    new Map<string, Cents>(),
  )

  const budgetByCat = new Map(budgets.map((b) => [b.categoryId, b]))
  const rows = categories
    .map((c) => ({ c, budget: budgetByCat.get(c.id), spent: spentByCat.get(c.id) ?? 0 }))
    .filter((r) => r.budget || r.spent > 0)
    .sort((a, b) => (b.budget ? 1 : 0) - (a.budget ? 1 : 0) || b.spent - a.spent)
  const unbudgeted = categories.filter((c) => !budgetByCat.has(c.id) && !(spentByCat.get(c.id) ?? 0))

  const totalLimit = budgets.reduce((a, b) => a + b.limitCents, 0)
  const totalSpentBudgeted = budgets.reduce((a, b) => a + (spentByCat.get(b.categoryId) ?? 0), 0)
  const over = rows.filter((r) => r.budget && r.spent > r.budget.limitCents).length

  const openEdit = (c: Category) => {
    setEditing(c)
    setLimit(budgetByCat.get(c.id)?.limitCents ?? null)
  }

  const save = async () => {
    if (!editing) return
    const existing = budgetByCat.get(editing.id)
    try {
      if (!limit) {
        if (existing) await db.budgets.delete(existing.id)
      } else if (existing) await updateRecord(db.budgets, existing.id, { limitCents: limit })
      else await createRecord<Budget>(db.budgets, { categoryId: editing.id, month, limitCents: limit })
      toast.success("Orçamento salvo.")
      setEditing(null)
    } catch {
      toast.error("Não foi possível salvar.")
    }
  }

  const copyPrevious = async () => {
    const prev = await db.budgets.where("month").equals(addMonthsYM(month, -1)).toArray()
    if (!prev.length) {
      toast.info("O mês anterior não tem orçamentos.")
      return
    }
    const toAdd = prev
      .filter((p) => !budgetByCat.has(p.categoryId))
      .map((p) => buildRecord<Budget>({ categoryId: p.categoryId, month, limitCents: p.limitCents }))
    await db.budgets.bulkAdd(toAdd)
    toast.success(`${toAdd.length} limites copiados.`)
  }

  return (
    <>
      <PageHeader
        title="Orçamentos"
        description="Limites de gasto por categoria em cada mês."
        actions={
          <Button variant="outline" onClick={copyPrevious}>
            <CopyPlus /> Copiar do mês anterior
          </Button>
        }
      />
      <MonthSwitcher value={month} onChange={setMonth} />

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
        <Stat label="Limite planejado" value={formatMoney(totalLimit)} />
        <Stat label="Gasto nas categorias orçadas" value={formatMoney(totalSpentBudgeted)} hint={totalLimit ? `${Math.round((totalSpentBudgeted / totalLimit) * 100)}% do limite` : undefined} />
        <Stat
          className="col-span-2 md:col-span-1"
          label="Disponível"
          value={<Money cents={totalLimit - totalSpentBudgeted} tone={totalLimit - totalSpentBudgeted < 0 ? "expense" : "neutral"} />}
          hint={over ? `${over} categoria(s) acima do limite` : "Nenhuma categoria estourada"}
          tone={over ? "expense" : "primary"}
        />
      </div>

      {rows.length === 0 ? (
        <EmptyState
          icon={PiggyBank}
          title={`Sem orçamentos em ${formatMonthLong(month)}`}
          description="Defina um limite para as categorias em que você quer controlar os gastos."
        />
      ) : (
        <Panel title="Categorias" bodyClassName="p-0 md:p-0">
          <ul className="divide-y">
            {rows.map(({ c, budget, spent }) => {
              const pct = budget ? Math.round((spent / budget.limitCents) * 100) : null
              return (
                <li key={c.id}>
                  <button className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-muted/50 md:px-5" onClick={() => openEdit(c)}>
                    <CategoryDot category={c} type="expense" />
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="truncate text-sm font-medium">{c.name}</span>
                        <span className="text-xs tabular text-muted-foreground">
                          <span className="font-medium text-foreground">{formatMoney(spent)}</span>
                          {budget ? ` de ${formatMoney(budget.limitCents)}` : " · sem limite"}
                        </span>
                      </div>
                      {budget ? (
                        <>
                          <ProgressBar value={spent} max={budget.limitCents} tone="auto" />
                          <div className="text-xs text-muted-foreground">
                            {spent > budget.limitCents
                              ? `Excedeu ${formatMoney(spent - budget.limitCents)} (${pct}%)`
                              : `Restam ${formatMoney(budget.limitCents - spent)} (${pct}%)`}
                          </div>
                        </>
                      ) : (
                        <div className="text-xs text-primary">Definir limite</div>
                      )}
                    </div>
                  </button>
                </li>
              )
            })}
          </ul>
        </Panel>
      )}

      {unbudgeted.length > 0 && (
        <Panel title="Adicionar limite" description="Categorias sem gastos e sem limite neste mês.">
          <div className="flex flex-wrap gap-2">
            {unbudgeted.map((c) => (
              <Button key={c.id} variant="outline" size="sm" onClick={() => openEdit(c)}>
                {c.name}
              </Button>
            ))}
          </div>
        </Panel>
      )}

      <Sheet
        open={!!editing}
        onOpenChange={(o) => !o && setEditing(null)}
        title={`Limite · ${editing?.name ?? ""}`}
        description={`Para ${formatMonthLong(month)}. Deixe vazio para remover.`}
        size="sm"
        footer={
          <>
            <Button variant="outline" size="lg" onClick={() => setEditing(null)}>
              Cancelar
            </Button>
            <Button size="lg" onClick={save}>
              Salvar
            </Button>
          </>
        }
      >
        <Field label="Limite mensal">
          <MoneyInput value={limit} onChange={setLimit} autoFocus />
        </Field>
      </Sheet>
    </>
  )
}
