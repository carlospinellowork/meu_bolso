"use client"

import * as React from "react"
import Link from "next/link"
import { ArrowLeft, Plus, Receipt } from "lucide-react"
import { toast } from "sonner"
import { useConfirm } from "@/components/common/confirm"
import { Checkbox, Field, FormGrid, MoneyInput, NativeSelect, Textarea } from "@/components/common/fields"
import { EmptyState, PageHeader, Pill, Stat } from "@/components/common/page"
import { Money } from "@/components/common/page"
import { Sheet } from "@/components/common/sheet"
import { Button, buttonVariants } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import type { FiscalInvoice } from "@/db/types"
import { currentMonth, formatDateBR, todayISO } from "@/lib/dates"
import type { Cents } from "@/lib/money"
import { LinkedDocuments } from "@/features/documents/components/linked-documents"
import { useMainCompany } from "@/features/shared/hooks"
import { useInvoices } from "../hooks"
import { invoiceTotals } from "../logic"
import { deleteInvoice, saveInvoice } from "../repo"

export function InvoicesView() {
  const company = useMainCompany()
  const invoices = useInvoices(company?.id)
  const [year, setYear] = React.useState(Number(todayISO().slice(0, 4)))
  const [editing, setEditing] = React.useState<FiscalInvoice | null>(null)
  const [creating, setCreating] = React.useState(false)

  const years = React.useMemo(() => {
    const set = new Set<number>([Number(todayISO().slice(0, 4))])
    for (const i of invoices) set.add(Number(i.issueDate.slice(0, 4)))
    return [...set].sort((a, b) => b - a)
  }, [invoices])
  const list = React.useMemo(
    () => invoices.filter((i) => i.issueDate.startsWith(`${year}-`)).sort((a, b) => b.issueDate.localeCompare(a.issueDate)),
    [invoices, year],
  )
  const totals = invoiceTotals(invoices, year, currentMonth())
  const isCurrentYear = year === Number(todayISO().slice(0, 4))

  return (
    <div className="space-y-6">
      <PageHeader
        title="Notas fiscais"
        description="Notas emitidas pela sua empresa."
        actions={
          <>
            <Link href="/empresa/" className={buttonVariants({ variant: "outline" })}>
              <ArrowLeft /> Empresa
            </Link>
            {company && (
              <Button onClick={() => setCreating(true)}>
                <Plus /> Nova nota
              </Button>
            )}
          </>
        }
      />
      {!company ? (
        <EmptyState
          icon={Receipt}
          title="Cadastre a empresa primeiro"
          description="As notas fiscais ficam ligadas à empresa."
          action={
            <Link href="/empresa/" className={buttonVariants()}>
              Ir para Empresa
            </Link>
          }
        />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3">
            <Stat label={`Emitido em ${year}`} value={<Money cents={totals.year} />} icon={Receipt} tone="income" hint="exclui canceladas" />
            {isCurrentYear && <Stat label="Emitido neste mês" value={<Money cents={totals.month} />} />}
          </div>
          <div className="max-w-40">
            <Field label="Ano">
              <NativeSelect value={year} onChange={(e) => setYear(Number(e.target.value))}>
                {years.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </NativeSelect>
            </Field>
          </div>
          {list.length === 0 ? (
            <EmptyState
              icon={Receipt}
              title={`Nenhuma nota em ${year}`}
              action={<Button onClick={() => setCreating(true)}>Nova nota</Button>}
            />
          ) : (
            <ul className="space-y-2">
              {list.map((i) => (
                <li key={i.id}>
                  <button
                    type="button"
                    onClick={() => setEditing(i)}
                    className="flex min-h-14 w-full items-center justify-between gap-3 rounded-xl border bg-card p-3 text-left hover:bg-muted/50"
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-medium">
                        NF {i.number} · {i.clientName}
                      </span>
                      <span className="mt-0.5 flex items-center gap-2 text-xs text-muted-foreground">
                        {formatDateBR(i.issueDate)}
                        <Pill tone={i.status === "emitida" ? "income" : "neutral"}>
                          {i.status === "emitida" ? "Emitida" : "Cancelada"}
                        </Pill>
                        {i.transactionId && <Pill tone="info">Recebimento lançado</Pill>}
                      </span>
                    </span>
                    <Money cents={i.amountCents} className={i.status === "cancelada" ? "line-through opacity-60" : "font-medium"} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
      {company && (
        <InvoiceForm
          open={creating || !!editing}
          invoice={editing}
          company={company}
          onClose={() => {
            setCreating(false)
            setEditing(null)
          }}
        />
      )}
    </div>
  )
}

function InvoiceForm({
  open,
  invoice,
  company,
  onClose,
}: {
  open: boolean
  invoice: FiscalInvoice | null
  company: { id: string; entityId: string }
  onClose: () => void
}) {
  if (!open) return null
  return <InvoiceFormInner key={invoice?.id ?? "nova"} invoice={invoice} company={company} onClose={onClose} />
}

function InvoiceFormInner({
  invoice,
  company,
  onClose,
}: {
  invoice: FiscalInvoice | null
  company: { id: string; entityId: string }
  onClose: () => void
}) {
  const confirm = useConfirm()
  const [number, setNumber] = React.useState(invoice?.number ?? "")
  const [date, setDate] = React.useState(invoice?.issueDate ?? todayISO())
  const [client, setClient] = React.useState(invoice?.clientName ?? "")
  const [doc, setDoc] = React.useState(invoice?.clientDoc ?? "")
  const [amount, setAmount] = React.useState<Cents | null>(invoice?.amountCents ?? null)
  const [status, setStatus] = React.useState<FiscalInvoice["status"]>(invoice?.status ?? "emitida")
  const [desc, setDesc] = React.useState(invoice?.serviceDescription ?? "")
  const [launch, setLaunch] = React.useState(false)
  const [busy, setBusy] = React.useState(false)

  async function save() {
    if (!number.trim()) return toast.error("Informe o número da nota.")
    if (!client.trim()) return toast.error("Informe o cliente.")
    if (!amount || amount <= 0) return toast.error("Informe o valor.")
    setBusy(true)
    try {
      await saveInvoice(
        company,
        {
          number: number.trim(),
          issueDate: date,
          clientName: client.trim(),
          clientDoc: doc.trim() || undefined,
          amountCents: amount,
          status,
          serviceDescription: desc.trim() || undefined,
          transactionId: invoice?.transactionId ?? null,
        },
        { id: invoice?.id, launchRevenue: launch && status === "emitida" },
      )
      toast.success(launch ? "Nota salva e recebimento lançado." : "Nota salva.")
      onClose()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível salvar.")
    } finally {
      setBusy(false)
    }
  }

  async function remove() {
    if (!invoice) return
    const ok = await confirm({
      title: "Excluir nota fiscal?",
      description: invoice.transactionId
        ? "O lançamento de faturamento vinculado não será apagado."
        : `NF ${invoice.number}`,
      confirmLabel: "Excluir",
      destructive: true,
    })
    if (!ok) return
    await deleteInvoice(invoice.id)
    toast.success("Nota excluída.")
    onClose()
  }

  return (
    <Sheet
      open
      onOpenChange={(v) => !v && onClose()}
      title={invoice ? `Nota ${invoice.number}` : "Nova nota fiscal"}
      footer={
        <>
          {invoice && (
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
        <FormGrid>
          <Field label="Número">
            <Input value={number} onChange={(e) => setNumber(e.target.value)} />
          </Field>
          <Field label="Data de emissão">
            <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </Field>
        </FormGrid>
        <FormGrid>
          <Field label="Cliente">
            <Input value={client} onChange={(e) => setClient(e.target.value)} />
          </Field>
          <Field label="CPF/CNPJ do cliente (opcional)">
            <Input value={doc} onChange={(e) => setDoc(e.target.value)} />
          </Field>
        </FormGrid>
        <FormGrid>
          <Field label="Valor">
            <MoneyInput value={amount} onChange={setAmount} />
          </Field>
          <Field label="Situação">
            <NativeSelect value={status} onChange={(e) => setStatus(e.target.value as FiscalInvoice["status"])}>
              <option value="emitida">Emitida</option>
              <option value="cancelada">Cancelada</option>
            </NativeSelect>
          </Field>
        </FormGrid>
        <Field label="Descrição do serviço (opcional)">
          <Textarea value={desc} onChange={(e) => setDesc(e.target.value)} />
        </Field>
        {!invoice?.transactionId && status === "emitida" && (
          <Checkbox
            checked={launch}
            onChange={setLaunch}
            label="Lançar recebimento"
            description="Cria um faturamento na empresa (categoria Faturamento) na data de emissão e vincula à nota."
          />
        )}
        {invoice && <LinkedDocuments targetType="fiscalInvoice" targetId={invoice.id} />}
      </div>
    </Sheet>
  )
}
