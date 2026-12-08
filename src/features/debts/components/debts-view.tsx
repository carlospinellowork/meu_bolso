"use client"

import * as React from "react"
import { useLiveQuery } from "dexie-react-hooks"
import { toast } from "sonner"
import { CheckCircle2, HandCoins, Pencil, Plus, Trash2 } from "lucide-react"
import { db } from "@/db/database"
import { DEBT_KIND_LABEL } from "@/db/catalog"
import { PF_ENTITY_ID, type Debt, type DebtKind } from "@/db/types"
import { EmptyState, Money, PageHeader, Panel, Pill, ProgressBar, Stat } from "@/components/common/page"
import { Checkbox, Field, FormGrid, MoneyInput, NativeSelect, Textarea } from "@/components/common/fields"
import { Sheet } from "@/components/common/sheet"
import { useConfirm } from "@/components/common/confirm"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { useEntities, useEntityName } from "@/features/shared/hooks"
import { LinkedDocuments } from "@/features/documents/components/linked-documents"
import { formatMonthShort, todayISO } from "@/lib/dates"
import { payoffMonth, remainingInstallments } from "../logic"
import { deleteDebt, registerPaidInstallment, saveDebt, type DebtDraft } from "../repo"

function emptyDraft(): DebtDraft {
  return {
    entityId: PF_ENTITY_ID, kind: "financiamento_veiculo", name: "", lender: "", principalCents: 0, balanceCents: 0,
    balanceAt: todayISO(), monthlyRatePct: null, installmentsTotal: 12, installmentsPaid: 0, installmentCents: 0, dueDay: 10, notes: "",
  }
}

export function DebtsView() {
  const debts = useLiveQuery(() => db.debts.toArray(), [])
  const entityName = useEntityName()
  const confirm = useConfirm()
  const [editing, setEditing] = React.useState<{ id: string | null; draft: DebtDraft } | null>(null)
  const [paying, setPaying] = React.useState<Debt | null>(null)

  const list = React.useMemo(() => (debts ?? []).filter((d) => !d.archivedAt).sort((a, b) => b.balanceCents - a.balanceCents), [debts])
  const totalBalance = list.reduce((s, d) => s + d.balanceCents, 0)
  const monthly = list.filter((d) => remainingInstallments(d) > 0).reduce((s, d) => s + d.installmentCents, 0)

  const openNew = () => setEditing({ id: null, draft: emptyDraft() })
  const openEdit = (d: Debt) =>
    setEditing({
      id: d.id,
      draft: {
        entityId: d.entityId, kind: d.kind, name: d.name, lender: d.lender ?? "", principalCents: d.principalCents,
        balanceCents: d.balanceCents, balanceAt: d.balanceAt, monthlyRatePct: d.monthlyRatePct ?? null,
        installmentsTotal: d.installmentsTotal, installmentsPaid: d.installmentsPaid, installmentCents: d.installmentCents,
        dueDay: d.dueDay, notes: d.notes ?? "",
      },
    })

  async function remove(d: Debt) {
    const extra = d.recurrenceId ? " As parcelas já lançadas como despesa recorrente não são apagadas." : ""
    if (!(await confirm({ title: "Excluir dívida?", description: `"${d.name}" será removida.${extra}`, confirmLabel: "Excluir", destructive: true }))) return
    try {
      await deleteDebt(d.id)
      toast.success("Dívida excluída")
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível excluir")
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Dívidas"
        description="Financiamentos, empréstimos e parcelamentos."
        actions={<Button onClick={openNew}><Plus /> Nova dívida</Button>}
      />

      {list.length > 0 && (
        <div className="grid gap-3 sm:grid-cols-2">
          <Stat label="Saldo devedor total" icon={HandCoins} tone="expense" value={<Money cents={totalBalance} />} />
          <Stat label="Parcelas por mês" value={<Money cents={monthly} />} hint={`${list.length} dívida(s) ativa(s)`} />
        </div>
      )}

      {debts && list.length === 0 ? (
        <EmptyState
          icon={HandCoins}
          title="Nenhuma dívida cadastrada"
          description="Cadastre financiamentos e empréstimos para acompanhar o saldo devedor e a quitação."
          action={<Button onClick={openNew}><Plus /> Nova dívida</Button>}
        />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2 2xl:grid-cols-3">
          {list.map((d) => {
            const payoff = payoffMonth(d)
            const done = remainingInstallments(d) === 0
            return (
              <Panel
                key={d.id}
                title={d.name}
                description={[DEBT_KIND_LABEL[d.kind], d.lender].filter(Boolean).join(" · ")}
                action={
                  <div className="flex items-center gap-1">
                    <Pill tone={d.entityId === PF_ENTITY_ID ? "neutral" : "info"}>{entityName(d.entityId) || "Pessoa física"}</Pill>
                  </div>
                }
              >
                <div className="space-y-3">
                  <div>
                    <p className="text-xs text-muted-foreground">Saldo devedor</p>
                    <Money cents={d.balanceCents} tone={d.balanceCents > 0 ? "expense" : "neutral"} className="text-2xl font-semibold tracking-tight" />
                  </div>
                  <div className="space-y-1.5">
                    <div className="flex justify-between text-xs text-muted-foreground">
                      <span>{d.installmentsPaid} de {d.installmentsTotal} parcelas pagas</span>
                      {done ? <Pill tone="income"><CheckCircle2 className="size-3" /> Quitada</Pill> : <span>{remainingInstallments(d)} restantes</span>}
                    </div>
                    <ProgressBar value={d.installmentsPaid} max={d.installmentsTotal} />
                  </div>
                  <dl className="grid grid-cols-3 gap-2 text-xs">
                    <div><dt className="text-muted-foreground">Parcela</dt><dd className="font-medium"><Money cents={d.installmentCents} /></dd></div>
                    <div><dt className="text-muted-foreground">Vencimento</dt><dd className="font-medium">Dia {d.dueDay}</dd></div>
                    <div><dt className="text-muted-foreground">Quitação</dt><dd className="font-medium">{payoff ? formatMonthShort(payoff) : "—"}</dd></div>
                  </dl>
                  {d.recurrenceId && <p className="text-xs text-muted-foreground">Parcelas lançadas como despesa recorrente.</p>}
                  <LinkedDocuments targetType="debt" targetId={d.id} />
                  <div className="flex flex-wrap gap-2 border-t pt-3">
                    <Button size="sm" disabled={done} onClick={() => setPaying(d)}><CheckCircle2 /> Registrar parcela paga</Button>
                    <Button variant="outline" size="sm" onClick={() => openEdit(d)}><Pencil /> Editar</Button>
                    <Button variant="ghost" size="sm" className="text-destructive" onClick={() => remove(d)}><Trash2 /> Excluir</Button>
                  </div>
                </div>
              </Panel>
            )
          })}
        </div>
      )}

      {editing && <DebtSheet key={editing.id ?? "new"} id={editing.id} initial={editing.draft} onClose={() => setEditing(null)} />}
      {paying && <PaySheet debt={paying} onClose={() => setPaying(null)} />}
    </div>
  )
}

function PaySheet({ debt, onClose }: { debt: Debt; onClose: () => void }) {
  const [amount, setAmount] = React.useState<number | null>(debt.installmentCents)
  const [saving, setSaving] = React.useState(false)

  async function submit() {
    if (amount === null || amount < 0) return
    setSaving(true)
    try {
      await registerPaidInstallment(debt, amount)
      toast.success("Parcela registrada")
      onClose()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível salvar")
      setSaving(false)
    }
  }

  return (
    <Sheet
      open
      onOpenChange={(o) => !o && onClose()}
      title="Registrar parcela paga"
      description={debt.name}
      size="sm"
      footer={
        <>
          <Button variant="outline" size="lg" onClick={onClose}>Cancelar</Button>
          <Button size="lg" disabled={saving || amount === null} onClick={submit}>Registrar</Button>
        </>
      }
    >
      <div className="space-y-4 pt-2">
        <Field label="Valor amortizado do saldo devedor" hint="Por padrão, o valor da parcela. Informe menos se parte dela for juros.">
          <MoneyInput value={amount} onChange={setAmount} autoFocus />
        </Field>
      </div>
    </Sheet>
  )
}

function DebtSheet({ id, initial, onClose }: { id: string | null; initial: DebtDraft; onClose: () => void }) {
  const [d, setD] = React.useState<DebtDraft>(initial)
  const [recurrence, setRecurrence] = React.useState(false)
  const [saving, setSaving] = React.useState(false)
  const entities = useEntities()
  const entityName = useEntityName()
  const set = <K extends keyof DebtDraft>(k: K, v: DebtDraft[K]) => setD((p) => ({ ...p, [k]: v }))
  const error = !d.name.trim()
    ? "Informe o nome"
    : d.installmentsTotal < 1 || d.installmentsPaid < 0 || d.installmentsPaid > d.installmentsTotal
      ? "Confira as parcelas"
      : d.dueDay < 1 || d.dueDay > 31
        ? "Dia de vencimento inválido"
        : null

  async function submit() {
    if (error) return
    setSaving(true)
    try {
      await saveDebt(id, { ...d, name: d.name.trim(), lender: d.lender?.trim() || undefined, notes: d.notes?.trim() || undefined }, recurrence)
      toast.success(id ? "Dívida atualizada" : "Dívida criada")
      onClose()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível salvar")
      setSaving(false)
    }
  }

  return (
    <Sheet
      open
      onOpenChange={(o) => !o && onClose()}
      title={id ? "Editar dívida" : "Nova dívida"}
      size="lg"
      footer={
        <>
          <Button variant="outline" size="lg" onClick={onClose}>Cancelar</Button>
          <Button size="lg" disabled={saving || !!error} onClick={submit}>Salvar</Button>
        </>
      }
    >
      <div className="space-y-4 pt-2">
        <Field label="Nome" error={error && !d.name.trim() ? error : null}>
          <Input value={d.name} onChange={(e) => set("name", e.target.value)} placeholder="Ex.: Financiamento do carro" autoFocus />
        </Field>
        <FormGrid>
          <Field label="Tipo">
            <NativeSelect value={d.kind} onChange={(e) => set("kind", e.target.value as DebtKind)}>
              {Object.entries(DEBT_KIND_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </NativeSelect>
          </Field>
          <Field label="Credor"><Input value={d.lender ?? ""} onChange={(e) => set("lender", e.target.value)} /></Field>
          <Field label="Valor contratado"><MoneyInput value={d.principalCents} onChange={(c) => set("principalCents", c ?? 0)} /></Field>
          <Field label="Saldo devedor atual"><MoneyInput value={d.balanceCents} onChange={(c) => set("balanceCents", c ?? 0)} /></Field>
          <Field label="Total de parcelas">
            <Input type="number" inputMode="numeric" min={1} value={d.installmentsTotal} onChange={(e) => set("installmentsTotal", Number(e.target.value))} />
          </Field>
          <Field label="Parcelas já pagas">
            <Input type="number" inputMode="numeric" min={0} value={d.installmentsPaid} onChange={(e) => set("installmentsPaid", Number(e.target.value))} />
          </Field>
          <Field label="Valor da parcela"><MoneyInput value={d.installmentCents} onChange={(c) => set("installmentCents", c ?? 0)} /></Field>
          <Field label="Dia de vencimento">
            <Input type="number" inputMode="numeric" min={1} max={31} value={d.dueDay} onChange={(e) => set("dueDay", Number(e.target.value))} />
          </Field>
          <Field label="Juros ao mês % (opcional)">
            <Input type="number" inputMode="decimal" step="0.01" value={d.monthlyRatePct ?? ""} onChange={(e) => set("monthlyRatePct", e.target.value === "" ? null : Number(e.target.value))} />
          </Field>
          <Field label="Titular">
            <NativeSelect value={d.entityId} onChange={(e) => set("entityId", e.target.value)}>
              {entities.map((en) => <option key={en.id} value={en.id}>{entityName(en.id) || en.name}</option>)}
            </NativeSelect>
          </Field>
        </FormGrid>
        {!id && (
          <Checkbox
            checked={recurrence}
            onChange={setRecurrence}
            label="Lançar parcelas como despesa recorrente"
            description="Cria uma despesa mensal na categoria Financiamento até a última parcela."
          />
        )}
        <Field label="Observações"><Textarea value={d.notes ?? ""} onChange={(e) => set("notes", e.target.value)} /></Field>
      </div>
    </Sheet>
  )
}
