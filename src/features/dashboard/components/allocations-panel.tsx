"use client"

import * as React from "react"
import { useLiveQuery } from "dexie-react-hooks"
import { Check, Pencil, Plus, Trash2, X } from "lucide-react"
import { toast } from "sonner"
import { db } from "@/db/database"
import { createRecord, updateRecord } from "@/db/repo"
import type { Allocation } from "@/db/types"
import { Panel, ProgressBar } from "@/components/common/page"
import { MoneyInput } from "@/components/common/fields"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { formatMoney, type Cents } from "@/lib/money"
import type { YearMonth } from "@/lib/dates"

/** "Planejamento do saldo": como usar o saldo projetado do mês. */
export function AllocationsPanel({ month, projected }: { month: YearMonth; projected: Cents }) {
  const allocations = useLiveQuery(() => db.allocations.where("month").equals(month).sortBy("createdAt"), [month], [] as Allocation[])
  const [desc, setDesc] = React.useState("")
  const [amount, setAmount] = React.useState<Cents | null>(null)
  const [editId, setEditId] = React.useState<string | null>(null)
  const [editDesc, setEditDesc] = React.useState("")
  const [editAmount, setEditAmount] = React.useState<Cents | null>(null)

  const total = allocations.reduce((a, x) => a + x.amountCents, 0)
  const free = projected - total

  const add = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!desc.trim() || !amount) return
    await createRecord<Allocation>(db.allocations, { month, description: desc.trim(), amountCents: amount })
    setDesc("")
    setAmount(null)
  }

  const saveEdit = async () => {
    if (!editId || !editDesc.trim() || !editAmount) return
    await updateRecord(db.allocations, editId, { description: editDesc.trim(), amountCents: editAmount })
    setEditId(null)
  }

  return (
    <Panel title="Planejamento do saldo" description="Distribua o saldo projetado antes de gastar.">
      <div className="space-y-4">
        <div className="space-y-2">
          <div className="flex items-baseline justify-between text-sm">
            <span className="text-muted-foreground">Alocado {formatMoney(total)}</span>
            <span className={free < 0 ? "font-medium text-expense" : "font-medium"}>
              Livre {formatMoney(free)}
            </span>
          </div>
          <ProgressBar value={total} max={Math.max(projected, 1)} tone={free < 0 ? "expense" : "primary"} />
        </div>

        {allocations.length > 0 && (
          <ul className="divide-y rounded-xl border">
            {allocations.map((a) =>
              editId === a.id ? (
                <li key={a.id} className="flex flex-col gap-2 p-2 sm:flex-row">
                  <Input value={editDesc} onChange={(e) => setEditDesc(e.target.value)} className="flex-1" />
                  <div className="flex gap-2">
                    <div className="w-36">
                      <MoneyInput value={editAmount} onChange={setEditAmount} />
                    </div>
                    <Button size="icon" aria-label="Salvar" onClick={saveEdit}>
                      <Check />
                    </Button>
                    <Button size="icon" variant="ghost" aria-label="Cancelar" onClick={() => setEditId(null)}>
                      <X />
                    </Button>
                  </div>
                </li>
              ) : (
                <li key={a.id} className="flex items-center gap-2 px-3 py-2 text-sm">
                  <span className="min-w-0 flex-1 truncate">{a.description}</span>
                  <span className="font-medium tabular">{formatMoney(a.amountCents)}</span>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label="Editar"
                    onClick={() => {
                      setEditId(a.id)
                      setEditDesc(a.description)
                      setEditAmount(a.amountCents)
                    }}
                  >
                    <Pencil />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label="Excluir"
                    onClick={async () => {
                      await db.allocations.delete(a.id)
                      toast.success("Item removido.")
                    }}
                  >
                    <Trash2 />
                  </Button>
                </li>
              ),
            )}
          </ul>
        )}

        <form onSubmit={add} className="flex flex-col gap-2 sm:flex-row">
          <Input placeholder="Ex.: Reserva, viagem, presente" value={desc} onChange={(e) => setDesc(e.target.value)} className="flex-1" />
          <div className="flex gap-2">
            <div className="flex-1 sm:w-36">
              <MoneyInput value={amount} onChange={setAmount} />
            </div>
            <Button type="submit" size="icon" aria-label="Adicionar" disabled={!desc.trim() || !amount}>
              <Plus />
            </Button>
          </div>
        </form>
      </div>
    </Panel>
  )
}
