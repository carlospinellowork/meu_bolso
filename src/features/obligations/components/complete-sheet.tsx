"use client"

import * as React from "react"
import { toast } from "sonner"
import { Field, MoneyInput, NativeSelect, Checkbox } from "@/components/common/fields"
import { Sheet } from "@/components/common/sheet"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import type { Obligation } from "@/db/types"
import { formatMoney, type Cents } from "@/lib/money"
import { todayISO } from "@/lib/dates"
import { useAccounts, useMainCompany } from "@/features/shared/hooks"
import { completeObligation, registerDasPayment } from "../repo"

/** Concluir uma obrigação; no DAS, oferece lançar o pagamento como despesa da empresa. */
export function CompleteSheet({ o, onClose }: { o: Obligation | null; onClose: () => void }) {
  if (!o) return null
  return <CompleteSheetInner key={o.id} o={o} onClose={onClose} />
}

function CompleteSheetInner({ o, onClose }: { o: Obligation; onClose: () => void }) {
  const company = useMainCompany()
  const accounts = useAccounts()
  const [date, setDate] = React.useState(todayISO())
  const [register, setRegister] = React.useState(true)
  const [amount, setAmount] = React.useState<Cents | null | undefined>(undefined)
  const [accountId, setAccountId] = React.useState("")
  const [busy, setBusy] = React.useState(false)

  const isDas = o.kind === "das" && !!company
  // Valor sugerido: o da obrigação ou o DAS mensal da empresa (até a pessoa digitar outro).
  const amountValue = amount === undefined ? (o.amountCents ?? company?.dasMonthlyCents ?? null) : amount
  async function save() {
    if (!date) return toast.error("Informe a data.")
    setBusy(true)
    try {
      if (isDas && register) {
        if (!amountValue || amountValue <= 0) {
          toast.error("Informe o valor pago do DAS.")
          return
        }
        await registerDasPayment(o, company!, { date, amountCents: amountValue, accountId: accountId || null })
        toast.success(`Pagamento de ${formatMoney(amountValue)} lançado e DAS concluído.`)
      } else {
        await completeObligation(o.id, date)
        toast.success("Marcada como concluída.")
      }
      onClose()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível concluir.")
    } finally {
      setBusy(false)
    }
  }

  return (
    <Sheet
      open
      onOpenChange={(v) => !v && onClose()}
      title="Concluir"
      description={o.title}
      size="sm"
      footer={
        <>
          <Button variant="outline" size="lg" onClick={onClose}>
            Cancelar
          </Button>
          <Button size="lg" disabled={busy} onClick={save}>
            {isDas && register ? "Lançar pagamento e concluir" : "Marcar como concluída"}
          </Button>
        </>
      }
    >
      <div className="space-y-4 pt-2">
        <Field label={isDas && register ? "Data do pagamento" : "Data de conclusão"}>
          <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </Field>
        {isDas && (
          <>
            <Checkbox
              checked={register}
              onChange={setRegister}
              label="Registrar pagamento"
              description="Cria uma despesa na empresa (categoria DAS, natureza imposto)."
            />
            {register && (
              <>
                <Field label="Valor pago" hint="Pré-preenchido com o valor mensal do DAS cadastrado na empresa.">
                  <MoneyInput value={amountValue} onChange={setAmount} />
                </Field>
                <Field label="Conta de saída (opcional)">
                  <NativeSelect value={accountId} onChange={(e) => setAccountId(e.target.value)}>
                    <option value="">Sem conta</option>
                    {accounts.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name}
                      </option>
                    ))}
                  </NativeSelect>
                </Field>
              </>
            )}
          </>
        )}
      </div>
    </Sheet>
  )
}
