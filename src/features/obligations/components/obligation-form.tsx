"use client"

import * as React from "react"
import { toast } from "sonner"
import { Field, MoneyInput, NativeSelect, Textarea } from "@/components/common/fields"
import { useConfirm } from "@/components/common/confirm"
import { Sheet } from "@/components/common/sheet"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { OBLIGATION_KIND_LABEL } from "@/db/catalog"
import type { Obligation, ObligationKind } from "@/db/types"
import { todayISO } from "@/lib/dates"
import type { Cents } from "@/lib/money"
import { createManualObligation, deleteManualObligation, updateObligation } from "../repo"
import { ProvenanceBadge } from "./provenance-badge"

const MANUAL_KINDS: ObligationKind[] = ["manual", "conta", "seguro", "documento", "contrato"]

/**
 * `target` = obrigação a editar; `creating` = nova tarefa manual.
 * Obrigações geradas por regra ou derivadas só têm data, valor e notas editáveis
 * (editar protege contra sobrescrita na sincronização).
 */
export function ObligationForm({
  target,
  creating,
  onClose,
}: {
  target: Obligation | null
  creating: boolean
  onClose: () => void
}) {
  if (!creating && !target) return null
  return <ObligationFormInner key={target?.id ?? "nova"} target={target} creating={creating} onClose={onClose} />
}

function ObligationFormInner({
  target,
  creating,
  onClose,
}: {
  target: Obligation | null
  creating: boolean
  onClose: () => void
}) {
  const confirm = useConfirm()
  const manual = creating || target?.origin === "manual"
  const [title, setTitle] = React.useState(target?.title ?? "")
  const [dueDate, setDueDate] = React.useState(target?.dueDate ?? todayISO())
  const [kind, setKind] = React.useState<ObligationKind>(target?.kind ?? "manual")
  const [amount, setAmount] = React.useState<Cents | null>(target?.amountCents ?? null)
  const [notes, setNotes] = React.useState(target?.notes ?? "")
  const [busy, setBusy] = React.useState(false)

  async function save() {
    if (manual && !title.trim()) return toast.error("Informe um título.")
    if (!dueDate) return toast.error("Informe a data.")
    setBusy(true)
    try {
      if (creating) {
        await createManualObligation({ title, kind, dueDate, amountCents: amount, notes })
        toast.success("Tarefa criada.")
      } else if (target) {
        await updateObligation(
          target.id,
          manual ? { title, kind, dueDate, amountCents: amount, notes } : { dueDate, amountCents: amount, notes },
        )
        toast.success("Alterações salvas.")
      }
      onClose()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível salvar.")
    } finally {
      setBusy(false)
    }
  }

  async function remove() {
    if (!target) return
    if (!(await confirm({ title: "Excluir tarefa?", description: target.title, confirmLabel: "Excluir", destructive: true }))) return
    await deleteManualObligation(target)
    toast.success("Tarefa excluída.")
    onClose()
  }

  return (
    <Sheet
      open
      onOpenChange={(v) => !v && onClose()}
      title={creating ? "Nova tarefa" : manual ? "Editar tarefa" : "Editar prazo"}
      description={
        !manual
          ? "Este prazo foi gerado pelo app. Se você alterar a data, ela deixa de ser atualizada automaticamente."
          : undefined
      }
      footer={
        <>
          {target && manual && (
            <Button variant="destructive" size="lg" onClick={remove} className="sm:mr-auto">
              Excluir
            </Button>
          )}
          <Button variant="outline" size="lg" onClick={onClose}>
            Cancelar
          </Button>
          <Button size="lg" disabled={busy} onClick={save}>
            Salvar
          </Button>
        </>
      }
    >
      <div className="space-y-4 pt-2">
        {!manual && target && (
          <div className="flex flex-wrap items-center gap-2 rounded-lg bg-muted/60 p-3 text-sm">
            <span className="font-medium">{target.title}</span>
            <ProvenanceBadge o={target} />
          </div>
        )}
        {manual && (
          <Field label="Título">
            <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Ex.: Renovar seguro do carro" autoFocus />
          </Field>
        )}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Data">
            <Input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
          </Field>
          {manual && (
            <Field label="Tipo">
              <NativeSelect value={kind} onChange={(e) => setKind(e.target.value as ObligationKind)}>
                {MANUAL_KINDS.map((k) => (
                  <option key={k} value={k}>
                    {OBLIGATION_KIND_LABEL[k]}
                  </option>
                ))}
              </NativeSelect>
            </Field>
          )}
        </div>
        <Field label="Valor (opcional)">
          <MoneyInput value={amount} onChange={setAmount} />
        </Field>
        <Field label="Notas (opcional)">
          <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} />
        </Field>
      </div>
    </Sheet>
  )
}
