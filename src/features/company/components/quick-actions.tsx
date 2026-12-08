"use client"

import * as React from "react"
import { toast } from "sonner"
import { Field, MoneyInput, NativeSelect } from "@/components/common/fields"
import { Sheet } from "@/components/common/sheet"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import type { Company } from "@/db/types"
import { todayISO } from "@/lib/dates"
import { formatMoney, type Cents } from "@/lib/money"
import { useAccounts } from "@/features/shared/hooks"
import { PAYOUT_LABEL, registerPayout, registerRevenue, type PayoutKind } from "../repo"

function AccountSelect({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const accounts = useAccounts()
  return (
    <NativeSelect value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="">Sem conta</option>
      {accounts.map((a) => (
        <option key={a.id} value={a.id}>
          {a.name}
        </option>
      ))}
    </NativeSelect>
  )
}

export function RevenueSheet({ open, company, onClose }: { open: boolean; company: Company; onClose: () => void }) {
  if (!open) return null
  return <RevenueSheetInner company={company} onClose={onClose} />
}

function RevenueSheetInner({ company, onClose }: { company: Company; onClose: () => void }) {
  const [amount, setAmount] = React.useState<Cents | null>(null)
  const [date, setDate] = React.useState(todayISO())
  const [desc, setDesc] = React.useState("")
  const [account, setAccount] = React.useState("")
  const [busy, setBusy] = React.useState(false)

  async function save() {
    if (!amount || amount <= 0) return toast.error("Informe o valor.")
    if (!date) return toast.error("Informe a data.")
    setBusy(true)
    try {
      await registerRevenue(company, { amountCents: amount, date, description: desc.trim() || "Faturamento", accountId: account || null })
      toast.success(`Faturamento de ${formatMoney(amount)} registrado.`)
      onClose()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível registrar.")
    } finally {
      setBusy(false)
    }
  }

  return (
    <Sheet
      open
      onOpenChange={(v) => !v && onClose()}
      title="Registrar faturamento"
      description="Entrada na empresa, contada no limite anual do MEI."
      size="sm"
      footer={
        <>
          <Button variant="outline" size="lg" onClick={onClose}>
            Cancelar
          </Button>
          <Button size="lg" disabled={busy} onClick={save}>
            Registrar
          </Button>
        </>
      }
    >
      <div className="space-y-4 pt-2">
        <Field label="Valor recebido">
          <MoneyInput value={amount} onChange={setAmount} autoFocus />
        </Field>
        <Field label="Data">
          <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </Field>
        <Field label="Descrição (opcional)">
          <Input value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="Ex.: Cliente X — serviço de março" />
        </Field>
        <Field label="Conta de destino (opcional)">
          <AccountSelect value={account} onChange={setAccount} />
        </Field>
      </div>
    </Sheet>
  )
}

export function PayoutSheet({ open, company, onClose }: { open: boolean; company: Company; onClose: () => void }) {
  if (!open) return null
  return <PayoutSheetInner company={company} onClose={onClose} />
}

function PayoutSheetInner({ company, onClose }: { company: Company; onClose: () => void }) {
  const [kind, setKind] = React.useState<PayoutKind>("pro_labore")
  const [amount, setAmount] = React.useState<Cents | null>(null)
  const [date, setDate] = React.useState(todayISO())
  const [pj, setPj] = React.useState("")
  const [pf, setPf] = React.useState("")
  const [busy, setBusy] = React.useState(false)

  async function save() {
    if (!amount || amount <= 0) return toast.error("Informe o valor.")
    if (!date) return toast.error("Informe a data.")
    setBusy(true)
    try {
      await registerPayout(company, { kind, amountCents: amount, date, pjAccountId: pj || null, pfAccountId: pf || null })
      toast.success(`${PAYOUT_LABEL[kind]} registrado (saída da empresa e entrada na pessoa física).`)
      onClose()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível registrar.")
    } finally {
      setBusy(false)
    }
  }

  return (
    <Sheet
      open
      onOpenChange={(v) => !v && onClose()}
      title="Pró-labore / distribuição de lucros"
      size="sm"
      footer={
        <>
          <Button variant="outline" size="lg" onClick={onClose}>
            Cancelar
          </Button>
          <Button size="lg" disabled={busy} onClick={save}>
            Registrar
          </Button>
        </>
      }
    >
      <div className="space-y-4 pt-2">
        <p className="rounded-lg bg-muted/60 p-3 text-xs text-muted-foreground">
          Este registro cria <strong className="text-foreground">dois lançamentos</strong>: uma saída na empresa (com a
          natureza escolhida) e a entrada correspondente na pessoa física, para que o dinheiro apareça nos dois lados.
        </p>
        <Field label="Tipo">
          <NativeSelect value={kind} onChange={(e) => setKind(e.target.value as PayoutKind)}>
            <option value="pro_labore">Pró-labore</option>
            <option value="distribuicao_lucros">Distribuição de lucros</option>
          </NativeSelect>
        </Field>
        <Field label="Valor">
          <MoneyInput value={amount} onChange={setAmount} autoFocus />
        </Field>
        <Field label="Data">
          <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </Field>
        <Field label="Conta de saída da empresa (opcional)">
          <AccountSelect value={pj} onChange={setPj} />
        </Field>
        <Field label="Conta de entrada pessoal (opcional)">
          <AccountSelect value={pf} onChange={setPf} />
        </Field>
      </div>
    </Sheet>
  )
}
