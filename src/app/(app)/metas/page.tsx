"use client"

import * as React from "react"
import { useLiveQuery } from "dexie-react-hooks"
import { Plus, ShieldCheck, Target, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { db } from "@/db/database"
import { createRecord, updateRecord } from "@/db/repo"
import type { Goal } from "@/db/types"
import { EmptyState, PageHeader, Pill, ProgressBar, Segmented, Stat } from "@/components/common/page"
import { Checkbox, Field, FormGrid, MoneyInput } from "@/components/common/fields"
import { Sheet } from "@/components/common/sheet"
import { useConfirm } from "@/components/common/confirm"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { diffDays, formatDateBR, todayISO } from "@/lib/dates"
import { formatMoney, type Cents } from "@/lib/money"

interface GoalForm {
  title: string
  target: Cents | null
  current: Cents | null
  deadline: string
  reserve: boolean
}

export default function MetasPage() {
  const confirm = useConfirm()
  const goals = useLiveQuery(() => db.goals.toArray(), [], [] as Goal[])
  const [editing, setEditing] = React.useState<Goal | "new" | null>(null)
  const [form, setForm] = React.useState<GoalForm>({ title: "", target: null, current: null, deadline: "", reserve: false })
  const [moving, setMoving] = React.useState<Goal | null>(null)
  const [moveKind, setMoveKind] = React.useState<"add" | "remove">("add")
  const [moveValue, setMoveValue] = React.useState<Cents | null>(null)

  const active = goals.filter((g) => !g.archivedAt).sort((a, b) => (a.systemKey === "reserve" ? -1 : b.systemKey === "reserve" ? 1 : a.title.localeCompare(b.title)))
  const totalSaved = active.reduce((a, g) => a + g.currentCents, 0)
  const totalTarget = active.reduce((a, g) => a + g.targetCents, 0)

  const openForm = (g: Goal | null) => {
    setEditing(g ?? "new")
    setForm(
      g
        ? { title: g.title, target: g.targetCents, current: g.currentCents, deadline: g.deadline ?? "", reserve: g.systemKey === "reserve" }
        : { title: "", target: null, current: 0, deadline: "", reserve: !active.some((x) => x.systemKey === "reserve") && active.length === 0 },
    )
  }

  const save = async () => {
    if (!form.title.trim() || !form.target) {
      toast.error("Informe o nome e o valor da meta.")
      return
    }
    const data = {
      title: form.title.trim(),
      targetCents: form.target,
      currentCents: form.current ?? 0,
      deadline: form.deadline || null,
      systemKey: form.reserve ? "reserve" : null,
    }
    if (form.reserve) {
      // Só uma meta pode ser a reserva de emergência.
      for (const g of active) if (g.systemKey === "reserve" && g.id !== (editing as Goal)?.id) await updateRecord(db.goals, g.id, { systemKey: null })
    }
    if (editing === "new") await createRecord<Goal>(db.goals, data)
    else if (editing) await updateRecord(db.goals, editing.id, data)
    toast.success("Meta salva.")
    setEditing(null)
  }

  const remove = async () => {
    if (!editing || editing === "new") return
    if (!(await confirm({ title: "Excluir meta?", description: editing.title, confirmLabel: "Excluir", destructive: true }))) return
    await db.goals.delete(editing.id)
    toast.success("Meta excluída.")
    setEditing(null)
  }

  const applyMove = async () => {
    if (!moving || !moveValue) return
    const next = Math.max(0, moving.currentCents + (moveKind === "add" ? moveValue : -moveValue))
    await updateRecord(db.goals, moving.id, { currentCents: next })
    toast.success(moveKind === "add" ? "Valor guardado." : "Valor retirado.")
    setMoving(null)
  }

  const today = todayISO()

  return (
    <>
      <PageHeader
        title="Metas"
        description="Objetivos de poupança, incluindo a reserva de emergência."
        actions={
          <Button onClick={() => openForm(null)}>
            <Plus /> Nova meta
          </Button>
        }
      />

      {active.length > 0 && (
        <div className="grid grid-cols-2 gap-3">
          <Stat label="Total guardado" value={formatMoney(totalSaved)} tone="income" />
          <Stat label="Objetivo somado" value={formatMoney(totalTarget)} hint={totalTarget ? `${Math.round((totalSaved / totalTarget) * 100)}% concluído` : undefined} />
        </div>
      )}

      {active.length === 0 ? (
        <EmptyState
          icon={Target}
          title="Nenhuma meta ainda"
          description="Comece pela reserva de emergência — o valor guardado aparece no Início."
          action={
            <Button onClick={() => openForm(null)}>
              <Plus /> Criar meta
            </Button>
          }
        />
      ) : (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {active.map((g) => {
            const pct = g.targetCents ? Math.min(100, Math.round((g.currentCents / g.targetCents) * 100)) : 0
            const remaining = Math.max(0, g.targetCents - g.currentCents)
            const daysLeft = g.deadline ? diffDays(today, g.deadline) : null
            const monthsLeft = daysLeft !== null ? Math.max(1, Math.ceil(daysLeft / 30)) : null
            return (
              <div key={g.id} className="flex flex-col gap-3 rounded-2xl border bg-card p-4">
                <div className="flex items-start justify-between gap-2">
                  <button className="min-w-0 text-left" onClick={() => openForm(g)}>
                    <div className="flex items-center gap-1.5 font-medium">
                      {g.systemKey === "reserve" && <ShieldCheck className="size-4 text-primary" />}
                      <span className="truncate">{g.title}</span>
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {g.deadline ? `Até ${formatDateBR(g.deadline)}` : "Sem prazo"}
                    </div>
                  </button>
                  {pct >= 100 ? <Pill tone="income">Concluída</Pill> : <Pill>{pct}%</Pill>}
                </div>
                <div>
                  <div className="text-xl font-semibold tabular">{formatMoney(g.currentCents)}</div>
                  <div className="text-xs text-muted-foreground">de {formatMoney(g.targetCents)}</div>
                </div>
                <ProgressBar value={g.currentCents} max={g.targetCents} />
                <div className="text-xs text-muted-foreground">
                  {remaining === 0
                    ? "Objetivo alcançado."
                    : monthsLeft && daysLeft! > 0
                      ? `Faltam ${formatMoney(remaining)} · cerca de ${formatMoney(Math.ceil(remaining / monthsLeft))}/mês`
                      : `Faltam ${formatMoney(remaining)}`}
                </div>
                <div className="mt-auto grid grid-cols-2 gap-2">
                  <Button variant="outline" onClick={() => { setMoving(g); setMoveKind("remove"); setMoveValue(null) }}>
                    Retirar
                  </Button>
                  <Button onClick={() => { setMoving(g); setMoveKind("add"); setMoveValue(null) }}>Guardar</Button>
                </div>
              </div>
            )
          })}
        </div>
      )}

      <Sheet
        open={!!editing}
        onOpenChange={(o) => !o && setEditing(null)}
        title={editing === "new" ? "Nova meta" : "Editar meta"}
        footer={
          <>
            {editing && editing !== "new" && (
              <Button variant="destructive" size="lg" className="sm:mr-auto" onClick={remove}>
                <Trash2 /> Excluir
              </Button>
            )}
            <Button variant="outline" size="lg" onClick={() => setEditing(null)}>
              Cancelar
            </Button>
            <Button size="lg" onClick={save}>
              Salvar
            </Button>
          </>
        }
      >
        <div className="space-y-4 pt-1">
          <Field label="Nome">
            <Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Ex.: Reserva de emergência" />
          </Field>
          <FormGrid>
            <Field label="Valor objetivo">
              <MoneyInput value={form.target} onChange={(v) => setForm({ ...form, target: v })} />
            </Field>
            <Field label="Já guardado">
              <MoneyInput value={form.current} onChange={(v) => setForm({ ...form, current: v })} />
            </Field>
          </FormGrid>
          <Field label="Prazo (opcional)">
            <Input type="date" value={form.deadline} onChange={(e) => setForm({ ...form, deadline: e.target.value })} />
          </Field>
          <Checkbox
            checked={form.reserve}
            onChange={(v) => setForm({ ...form, reserve: v })}
            label="É a reserva de emergência"
            description="O valor aparece no Início como reserva guardada."
          />
        </div>
      </Sheet>

      <Sheet
        open={!!moving}
        onOpenChange={(o) => !o && setMoving(null)}
        title={moving?.title ?? ""}
        size="sm"
        footer={
          <>
            <Button variant="outline" size="lg" onClick={() => setMoving(null)}>
              Cancelar
            </Button>
            <Button size="lg" onClick={applyMove} disabled={!moveValue}>
              Confirmar
            </Button>
          </>
        }
      >
        <div className="space-y-4 pt-1">
          <Segmented
            value={moveKind}
            onChange={setMoveKind}
            options={[
              { value: "add", label: "Guardar" },
              { value: "remove", label: "Retirar" },
            ]}
          />
          <Field label="Valor">
            <MoneyInput value={moveValue} onChange={setMoveValue} autoFocus />
          </Field>
        </div>
      </Sheet>
    </>
  )
}
