"use client"

import * as React from "react"
import { toast } from "sonner"
import { Repeat, Trash2 } from "lucide-react"
import { Sheet } from "@/components/common/sheet"
import { Field, FormGrid, MoneyInput, NativeSelect, Textarea } from "@/components/common/fields"
import { Segmented } from "@/components/common/page"
import { useConfirm } from "@/components/common/confirm"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { PJ_NATURE_LABEL } from "@/db/catalog"
import { PF_ENTITY_ID, type PJNature, type Transaction, type TxType } from "@/db/types"
import { addMonthsYM, monthOf, todayISO } from "@/lib/dates"
import { useAccounts, useCards, useCategories, useCompanies } from "@/features/shared/hooks"
import {
  createInstallments,
  createRecurring,
  createTransaction,
  deleteInstallmentGroup,
  deleteTransaction,
  emptyDraft,
  endRecurrenceFrom,
  repeatTransaction,
  updateRecurrenceFrom,
  updateTransaction,
  type TxDraft,
} from "../repo"

type Repetition = "unica" | "parcelada" | "mensal"

interface Props {
  open: boolean
  onOpenChange: (o: boolean) => void
  /** Lançamento a editar; ausente = novo. */
  editing?: Transaction | null
  defaultType?: TxType
  defaultDate?: string
}

export function TransactionForm({ open, onOpenChange, editing, defaultType = "expense", defaultDate }: Props) {
  const confirm = useConfirm()
  const accounts = useAccounts()
  const cards = useCards()
  const companies = useCompanies()
  const [draft, setDraft] = React.useState<TxDraft>(() => emptyDraft(defaultType, PF_ENTITY_ID))
  const [repetition, setRepetition] = React.useState<Repetition>("unica")
  const [installments, setInstallments] = React.useState(2)
  const [endMonth, setEndMonth] = React.useState("")
  const [payWith, setPayWith] = React.useState<"conta" | "cartao">("conta")
  const [repeatMonths, setRepeatMonths] = React.useState(0)
  const [saving, setSaving] = React.useState(false)
  const [errors, setErrors] = React.useState<Record<string, string>>({})

  const categories = useCategories(draft.type === "income" ? "income" : "expense")
  const isPJ = draft.entityId !== PF_ENTITY_ID

  React.useEffect(() => {
    if (!open) return
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reinicia o formulário ao abrir
    setErrors({})
    setRepeatMonths(0)
    if (editing) {
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { id, createdAt, updatedAt, ...rest } = editing
      setDraft(rest)
      setPayWith(editing.cardId ? "cartao" : "conta")
      setRepetition("unica")
    } else {
      setDraft(emptyDraft(defaultType, PF_ENTITY_ID, defaultDate ?? todayISO()))
      setPayWith("conta")
      setRepetition("unica")
      setInstallments(2)
      setEndMonth("")
    }
  }, [open, editing, defaultType, defaultDate])

  const set = <K extends keyof TxDraft>(k: K, v: TxDraft[K]) => setDraft((d) => ({ ...d, [k]: v }))

  const validate = (): boolean => {
    const e: Record<string, string> = {}
    if (!draft.amountCents || draft.amountCents <= 0) e.amount = "Informe um valor maior que zero."
    if (!draft.description.trim()) e.description = "Descreva o lançamento."
    if (!draft.date) e.date = "Informe a data."
    if (draft.type === "transfer") {
      if (!draft.accountId || !draft.toAccountId) e.accounts = "Escolha a conta de origem e a de destino."
      else if (draft.accountId === draft.toAccountId) e.accounts = "Origem e destino precisam ser diferentes."
    }
    if (payWith === "cartao" && draft.type === "expense" && !draft.cardId) e.card = "Escolha o cartão."
    if (repetition === "parcelada" && (installments < 2 || installments > 120)) e.installments = "Entre 2 e 120 parcelas."
    setErrors(e)
    return Object.keys(e).length === 0
  }

  const normalized = (): TxDraft => {
    const d: TxDraft = { ...draft, description: draft.description.trim() }
    if (d.type === "transfer") {
      d.categoryId = null
      d.cardId = null
      d.pjNature = null
    } else {
      d.toAccountId = null
      if (payWith === "cartao" && d.type === "expense") d.accountId = null
      else d.cardId = null
    }
    if (!isPJ) d.pjNature = null
    return d
  }

  const save = async () => {
    if (!validate()) return
    setSaving(true)
    try {
      const d = normalized()
      if (editing) {
        if (editing.recurrenceId) {
          const all = await confirm({
            title: "Lançamento recorrente",
            description: "Aplicar a alteração também aos próximos lançamentos previstos desta série?",
            confirmLabel: "Este e os próximos",
            cancelLabel: "Só este",
          })
          if (all) await updateRecurrenceFrom(editing.id, d)
          else await updateTransaction(editing.id, d)
        } else {
          await updateTransaction(editing.id, d)
        }
        if (repeatMonths > 0) {
          const n = await repeatTransaction(editing.id, repeatMonths)
          toast.success(`Lançamento atualizado e repetido em ${n} meses.`)
        } else toast.success("Lançamento atualizado.")
      } else if (repetition === "parcelada" && d.type !== "transfer") {
        await createInstallments(d, installments)
        toast.success(`${installments} parcelas criadas.`)
      } else if (repetition === "mensal" && d.type !== "transfer") {
        await createRecurring(d, endMonth || null)
        toast.success("Lançamento recorrente criado.")
      } else {
        await createTransaction(d)
        toast.success("Lançamento salvo.")
      }
      onOpenChange(false)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Não foi possível salvar.")
    } finally {
      setSaving(false)
    }
  }

  const remove = async () => {
    if (!editing) return
    try {
      if (editing.recurrenceId) {
        const ok = await confirm({
          title: "Excluir lançamento recorrente",
          description: "Excluir este e encerrar a série (os lançamentos já pagos são mantidos)?",
          confirmLabel: "Excluir e encerrar série",
          destructive: true,
        })
        if (!ok) return
        await endRecurrenceFrom(editing.id)
      } else if (editing.installmentGroupId) {
        const all = await confirm({
          title: "Excluir parcelamento?",
          description: `Este lançamento é a parcela ${editing.installmentN}/${editing.installmentTotal}. Deseja excluir todas as parcelas?`,
          confirmLabel: "Excluir todas",
          cancelLabel: "Só esta parcela",
          destructive: true,
        })
        if (all) await deleteInstallmentGroup(editing.installmentGroupId)
        else await deleteTransaction(editing.id)
      } else {
        const ok = await confirm({ title: "Excluir lançamento?", confirmLabel: "Excluir", destructive: true })
        if (!ok) return
        await deleteTransaction(editing.id)
      }
      toast.success("Lançamento excluído.")
      onOpenChange(false)
    } catch {
      toast.error("Não foi possível excluir.")
    }
  }

  const title = editing ? "Editar lançamento" : "Novo lançamento"

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title={title}
      size="lg"
      footer={
        <>
          {editing && (
            <Button variant="destructive" size="lg" className="sm:mr-auto" onClick={remove}>
              <Trash2 /> Excluir
            </Button>
          )}
          <Button variant="outline" size="lg" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button size="lg" onClick={save} disabled={saving}>
            {saving ? "Salvando…" : "Salvar"}
          </Button>
        </>
      }
    >
      <div className="space-y-4 pt-1">
        {!editing && (
          <Segmented
            className="w-full"
            value={draft.type}
            onChange={(t) => setDraft((d) => ({ ...d, type: t, categoryId: null }))}
            options={[
              { value: "expense", label: "Despesa" },
              { value: "income", label: "Receita" },
              { value: "transfer", label: "Transferência" },
            ]}
          />
        )}

        <FormGrid>
          <Field label={repetition === "parcelada" ? "Valor total" : "Valor"} error={errors.amount}>
            <MoneyInput value={draft.amountCents || null} onChange={(c) => set("amountCents", c ?? 0)} autoFocus={!editing} invalid={!!errors.amount} />
          </Field>
          <Field label="Data" error={errors.date}>
            <Input
              type="date"
              value={draft.date}
              onChange={(e) => {
                const date = e.target.value
                setDraft((d) => ({ ...d, date, status: editing ? d.status : date <= todayISO() ? "paid" : "planned" }))
              }}
            />
          </Field>
        </FormGrid>

        <Field label="Descrição" error={errors.description}>
          <Input
            value={draft.description}
            placeholder={draft.type === "income" ? "Ex.: Salário, nota fiscal 123" : "Ex.: Mercado, conta de luz"}
            onChange={(e) => set("description", e.target.value)}
            maxLength={200}
          />
        </Field>

        {draft.type !== "transfer" && (
          <FormGrid>
            <Field label="Categoria">
              <NativeSelect value={draft.categoryId ?? ""} onChange={(e) => set("categoryId", e.target.value || null)}>
                <option value="">Sem categoria</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </NativeSelect>
            </Field>
            <Field label="Titular">
              <NativeSelect value={draft.entityId} onChange={(e) => set("entityId", e.target.value)}>
                <option value={PF_ENTITY_ID}>Pessoa física</option>
                {companies.map((c) => (
                  <option key={c.id} value={c.entityId}>
                    {c.nomeFantasia || c.razaoSocial} (PJ)
                  </option>
                ))}
              </NativeSelect>
            </Field>
          </FormGrid>
        )}

        {isPJ && draft.type !== "transfer" && (
          <Field label="Natureza (empresa)" hint="Usado no resumo do MEI e na comprovação de renda.">
            <NativeSelect value={draft.pjNature ?? ""} onChange={(e) => set("pjNature", (e.target.value || null) as PJNature | null)}>
              <option value="">Não informar</option>
              {Object.entries(PJ_NATURE_LABEL).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </NativeSelect>
          </Field>
        )}

        {draft.type === "transfer" ? (
          <FormGrid>
            <Field label="De (origem)" error={errors.accounts}>
              <NativeSelect value={draft.accountId ?? ""} onChange={(e) => set("accountId", e.target.value || null)}>
                <option value="">Escolha…</option>
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </NativeSelect>
            </Field>
            <Field label="Para (destino)">
              <NativeSelect value={draft.toAccountId ?? ""} onChange={(e) => set("toAccountId", e.target.value || null)}>
                <option value="">Escolha…</option>
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </NativeSelect>
            </Field>
            {accounts.length < 2 && (
              <p className="text-xs text-muted-foreground sm:col-span-2">Cadastre ao menos duas contas em Contas para registrar transferências.</p>
            )}
          </FormGrid>
        ) : (
          <div className="space-y-3">
            {draft.type === "expense" && cards.length > 0 && (
              <Segmented
                value={payWith}
                onChange={setPayWith}
                options={[
                  { value: "conta", label: "Conta / dinheiro" },
                  { value: "cartao", label: "Cartão de crédito" },
                ]}
              />
            )}
            {payWith === "cartao" && draft.type === "expense" ? (
              <Field label="Cartão" error={errors.card}>
                <NativeSelect value={draft.cardId ?? ""} onChange={(e) => set("cardId", e.target.value || null)}>
                  <option value="">Escolha…</option>
                  {cards.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </NativeSelect>
              </Field>
            ) : (
              <Field label="Conta" hint={accounts.length === 0 ? "Opcional. Cadastre contas para acompanhar saldos." : undefined}>
                <NativeSelect value={draft.accountId ?? ""} onChange={(e) => set("accountId", e.target.value || null)}>
                  <option value="">Não informar</option>
                  {accounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </NativeSelect>
              </Field>
            )}
          </div>
        )}

        <Field label="Situação">
          <Segmented
            value={draft.status}
            onChange={(s) => set("status", s)}
            options={[
              { value: "paid", label: draft.type === "income" ? "Recebido" : "Pago" },
              { value: "planned", label: "Previsto" },
            ]}
          />
        </Field>

        {!editing && draft.type !== "transfer" && (
          <div className="space-y-3 rounded-xl border bg-muted/30 p-3">
            <div className="flex items-center gap-2 text-sm font-medium">
              <Repeat className="size-4 text-muted-foreground" /> Repetição
            </div>
            <Segmented
              value={repetition}
              onChange={setRepetition}
              options={[
                { value: "unica", label: "Única" },
                { value: "parcelada", label: "Parcelada" },
                { value: "mensal", label: "Todo mês" },
              ]}
            />
            {repetition === "parcelada" && (
              <Field label="Número de parcelas" error={errors.installments} hint="O valor total é dividido; cada parcela cai num mês.">
                <Input type="number" inputMode="numeric" min={2} max={120} value={installments} onChange={(e) => setInstallments(Number(e.target.value))} />
              </Field>
            )}
            {repetition === "mensal" && (
              <Field label="Repetir até (opcional)" hint="Sem data final, os próximos meses são gerados automaticamente.">
                <Input type="month" value={endMonth} min={monthOf(draft.date)} onChange={(e) => setEndMonth(e.target.value)} />
              </Field>
            )}
          </div>
        )}

        {editing && !editing.recurrenceId && (
          <Field label="Repetir este lançamento" hint="Cria cópias previstas nos meses seguintes.">
            <NativeSelect value={repeatMonths} onChange={(e) => setRepeatMonths(Number(e.target.value))}>
              <option value={0}>Não repetir</option>
              {[1, 2, 3, 6, 12].map((n) => (
                <option key={n} value={n}>
                  Nos próximos {n} {n === 1 ? "mês" : "meses"} (até {addMonthsYM(monthOf(draft.date), n)})
                </option>
              ))}
            </NativeSelect>
          </Field>
        )}

        <Field label="Observações">
          <Textarea value={draft.notes ?? ""} onChange={(e) => set("notes", e.target.value)} rows={2} />
        </Field>
      </div>
    </Sheet>
  )
}
