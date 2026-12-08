"use client"

import * as React from "react"
import { useLiveQuery } from "dexie-react-hooks"
import { toast } from "sonner"
import { Archive, ArchiveRestore, CheckCircle2, CreditCard, Pencil, Plus, Trash2, Undo2 } from "lucide-react"
import { db } from "@/db/database"
import { PF_ENTITY_ID, type Card, type CardStatement, type Transaction } from "@/db/types"
import { EmptyState, Money, MonthSwitcher, PageHeader, Panel, Pill, ProgressBar } from "@/components/common/page"
import { Field, FormGrid, MoneyInput, NativeSelect } from "@/components/common/fields"
import { Sheet } from "@/components/common/sheet"
import { useConfirm } from "@/components/common/confirm"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { useAccounts, useEntities, useEntityName } from "@/features/shared/hooks"
import { LinkedDocuments } from "@/features/documents/components/linked-documents"
import { statementClosingDate, statementDueDate, statementTotal } from "@/features/transactions/logic"
import { formatDateBR, formatDateShort, todayISO, type YearMonth } from "@/lib/dates"
import { currentStatementMonth, statementPurchases, statementState, usedLimit } from "../logic"
import { cardPurchaseCount, deleteCard, markStatementPaid, saveCard, setCardArchived, undoStatementPaid, type CardDraft } from "../repo"

const EMPTY_TX: Transaction[] = []
const EMPTY_ST: CardStatement[] = []

function emptyDraft(): CardDraft {
  return { entityId: PF_ENTITY_ID, name: "", institution: "", limitCents: undefined, closingDay: 5, dueDay: 12, paymentAccountId: null }
}

export function CardsView() {
  const cardsRaw = useLiveQuery(() => db.cards.toArray(), [])
  const txs = useLiveQuery(() => db.transactions.toArray(), [], EMPTY_TX)
  const statements = useLiveQuery(() => db.cardStatements.toArray(), [], EMPTY_ST)
  const confirm = useConfirm()
  const [showArchived, setShowArchived] = React.useState(false)
  const [editing, setEditing] = React.useState<{ id: string | null; draft: CardDraft } | null>(null)

  const sorted = React.useMemo(() => (cardsRaw ?? []).slice().sort((a, b) => a.name.localeCompare(b.name, "pt-BR")), [cardsRaw])
  const active = sorted.filter((c) => !c.archivedAt)
  const archived = sorted.filter((c) => c.archivedAt)

  const openNew = () => setEditing({ id: null, draft: emptyDraft() })
  const openEdit = (c: Card) =>
    setEditing({
      id: c.id,
      draft: {
        entityId: c.entityId, name: c.name, institution: c.institution ?? "", limitCents: c.limitCents,
        closingDay: c.closingDay, dueDay: c.dueDay, paymentAccountId: c.paymentAccountId ?? null, color: c.color,
      },
    })

  async function remove(c: Card) {
    const n = await cardPurchaseCount(c.id)
    if (n > 0) {
      toast.error(`Este cartão tem ${n} compra(s) lançada(s). Arquive em vez de excluir.`)
      return
    }
    if (await confirm({ title: "Excluir cartão?", description: `"${c.name}" será removido.`, confirmLabel: "Excluir", destructive: true })) {
      try {
        await deleteCard(c.id)
        toast.success("Cartão excluído")
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "Não foi possível excluir")
      }
    }
  }

  async function toggleArchive(c: Card) {
    try {
      await setCardArchived(c.id, !c.archivedAt)
      toast.success(c.archivedAt ? "Cartão reativado" : "Cartão arquivado")
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível atualizar")
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Cartões"
        description="Faturas, limite usado e pagamentos."
        actions={<Button onClick={openNew}><Plus /> Novo cartão</Button>}
      />

      {cardsRaw && active.length === 0 ? (
        <EmptyState
          icon={CreditCard}
          title="Nenhum cartão cadastrado"
          description="Cadastre um cartão para lançar compras e acompanhar as faturas."
          action={<Button onClick={openNew}><Plus /> Novo cartão</Button>}
        />
      ) : (
        <div className="grid gap-4 xl:grid-cols-2">
          {active.map((c) => (
            <CardPanel key={c.id} card={c} txs={txs} statements={statements} onEdit={() => openEdit(c)} onArchive={() => toggleArchive(c)} onDelete={() => remove(c)} />
          ))}
        </div>
      )}

      {archived.length > 0 && (
        <div className="space-y-3">
          <Button variant="ghost" size="sm" onClick={() => setShowArchived((v) => !v)}>
            {showArchived ? "Ocultar" : "Mostrar"} arquivados ({archived.length})
          </Button>
          {showArchived && (
            <div className="grid gap-2 md:grid-cols-2">
              {archived.map((c) => (
                <div key={c.id} className="flex min-h-14 items-center justify-between gap-3 rounded-2xl border bg-card px-4 py-2 text-muted-foreground">
                  <span className="truncate text-sm">{c.name}</span>
                  <Button variant="ghost" size="sm" onClick={() => toggleArchive(c)}><ArchiveRestore /> Reativar</Button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {editing && <CardSheet key={editing.id ?? "new"} id={editing.id} initial={editing.draft} onClose={() => setEditing(null)} />}
    </div>
  )
}

function CardPanel({
  card, txs, statements, onEdit, onArchive, onDelete,
}: {
  card: Card
  txs: Transaction[]
  statements: CardStatement[]
  onEdit: () => void
  onArchive: () => void
  onDelete: () => void
}) {
  const [month, setMonth] = React.useState<YearMonth>(() => currentStatementMonth(card))
  const [paying, setPaying] = React.useState(false)
  const accounts = useAccounts()
  const confirm = useConfirm()

  const total = statementTotal(txs, card.id, month)
  const statement = statements.find((s) => s.cardId === card.id && s.month === month)
  const state = statementState(card, month, statement, total)
  const purchases = React.useMemo(() => statementPurchases(txs, card.id, month), [txs, card.id, month])
  const used = React.useMemo(() => usedLimit(txs, card.id, statements), [txs, card.id, statements])
  const limit = card.limitCents ?? 0
  const available = limit - used
  const accountName = accounts.find((a) => a.id === statement?.paidFromAccountId)?.name

  async function undo() {
    if (!(await confirm({ title: "Desfazer pagamento?", description: "A fatura volta a ficar em aberto e o saldo da conta é restaurado.", confirmLabel: "Desfazer" }))) return
    try {
      await undoStatementPaid(card.id, month)
      toast.success("Pagamento desfeito")
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível desfazer")
    }
  }

  return (
    <Panel
      className={state === "overdue" ? "border-expense/40" : undefined}
      title={card.name}
      description={[card.institution, `Fecha dia ${card.closingDay} · vence dia ${card.dueDay}`].filter(Boolean).join(" · ")}
      action={
        <div className="flex gap-1">
          <Button variant="ghost" size="icon-sm" aria-label="Editar" onClick={onEdit}><Pencil /></Button>
          <Button variant="ghost" size="icon-sm" aria-label="Arquivar" onClick={onArchive}><Archive /></Button>
          <Button variant="ghost" size="icon-sm" aria-label="Excluir" className="text-destructive" onClick={onDelete}><Trash2 /></Button>
        </div>
      }
    >
      <div className="space-y-4">
        {limit > 0 && (
          <div className="space-y-1.5">
            <div className="flex items-baseline justify-between text-xs text-muted-foreground">
              <span>Limite usado</span>
              <span className="tabular"><Money cents={used} /> de <Money cents={limit} /></span>
            </div>
            <ProgressBar value={used} max={limit} tone="auto" />
            <p className="text-xs text-muted-foreground">
              Disponível: <Money cents={available} tone={available < 0 ? "expense" : "neutral"} />
            </p>
          </div>
        )}

        <div className="flex justify-center"><MonthSwitcher value={month} onChange={setMonth} /></div>

        <div className={state === "overdue" ? "rounded-xl bg-expense-soft p-3" : "rounded-xl bg-muted/60 p-3"}>
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs text-muted-foreground">Fatura</p>
              <Money cents={total} className="text-2xl font-semibold tracking-tight" tone={state === "overdue" ? "expense" : "neutral"} />
            </div>
            {state === "paid" && <Pill tone="income"><CheckCircle2 className="size-3" /> Paga</Pill>}
            {state === "overdue" && <Pill tone="expense">Vencida</Pill>}
            {state === "open" && month === currentStatementMonth(card) && <Pill tone="primary">Atual</Pill>}
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            Fecha em {formatDateBR(statementClosingDate(month, card))} · vence em {formatDateBR(statementDueDate(month, card.dueDay))}
          </p>
          {state === "paid" && statement && (
            <p className="mt-1 text-xs text-muted-foreground">
              Paga em {formatDateBR(statement.paidAt)}{accountName ? ` via ${accountName}` : ""}
              {statement.paidAmountCents != null && <> · <Money cents={statement.paidAmountCents} /></>}
            </p>
          )}
          <div className="mt-3">
            {state === "paid" ? (
              <Button variant="outline" size="sm" onClick={undo}><Undo2 /> Desfazer pagamento</Button>
            ) : (
              <Button size="sm" disabled={total <= 0} onClick={() => setPaying(true)}><CheckCircle2 /> Marcar fatura como paga</Button>
            )}
          </div>
        </div>

        <div>
          <p className="mb-1 text-xs font-medium text-muted-foreground">Compras da fatura</p>
          {purchases.length === 0 ? (
            <p className="py-2 text-sm text-muted-foreground">Nenhuma compra nesta fatura.</p>
          ) : (
            <ul className="divide-y">
              {purchases.map((t) => (
                <li key={t.id} className="flex min-h-11 items-center justify-between gap-3 py-1.5 text-sm">
                  <span className="min-w-0">
                    <span className="block truncate">{t.description}</span>
                    <span className="text-xs text-muted-foreground">{formatDateShort(t.date)}</span>
                  </span>
                  <Money cents={t.amountCents} signed tone={t.type === "income" ? "income" : "expense"} />
                </li>
              ))}
            </ul>
          )}
        </div>

        <LinkedDocuments targetType="card" targetId={card.id} />
      </div>

      {paying && (
        <PaySheet
          cardId={card.id}
          month={month}
          total={total}
          defaultAccountId={card.paymentAccountId ?? null}
          onClose={() => setPaying(false)}
        />
      )}
    </Panel>
  )
}

function PaySheet({ cardId, month, total, defaultAccountId, onClose }: { cardId: string; month: YearMonth; total: number; defaultAccountId: string | null; onClose: () => void }) {
  const accounts = useAccounts()
  const [accountId, setAccountId] = React.useState<string>(defaultAccountId ?? "")
  const [date, setDate] = React.useState(todayISO())
  const [amount, setAmount] = React.useState<number | null>(total)
  const [saving, setSaving] = React.useState(false)

  async function submit() {
    if (!amount || amount <= 0) return
    setSaving(true)
    try {
      await markStatementPaid(cardId, month, amount, accountId || null, date)
      toast.success("Fatura marcada como paga")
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
      title="Pagar fatura"
      size="sm"
      footer={
        <>
          <Button variant="outline" size="lg" onClick={onClose}>Cancelar</Button>
          <Button size="lg" disabled={saving || !amount || amount <= 0} onClick={submit}>Confirmar pagamento</Button>
        </>
      }
    >
      <div className="space-y-4 pt-2">
        <Field label="Valor pago"><MoneyInput value={amount} onChange={setAmount} /></Field>
        <Field label="Data do pagamento"><Input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
        <Field label="Paga com a conta" hint="O valor sai do saldo desta conta.">
          <NativeSelect value={accountId} onChange={(e) => setAccountId(e.target.value)}>
            <option value="">Não descontar de nenhuma conta</option>
            {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </NativeSelect>
        </Field>
      </div>
    </Sheet>
  )
}

function CardSheet({ id, initial, onClose }: { id: string | null; initial: CardDraft; onClose: () => void }) {
  const [d, setD] = React.useState<CardDraft>(initial)
  const [saving, setSaving] = React.useState(false)
  const accounts = useAccounts()
  const entities = useEntities()
  const entityName = useEntityName()
  const set = <K extends keyof CardDraft>(k: K, v: CardDraft[K]) => setD((p) => ({ ...p, [k]: v }))
  const dayOk = (n: number) => Number.isInteger(n) && n >= 1 && n <= 31
  const error = !d.name.trim() ? "Informe o nome" : !dayOk(d.closingDay) || !dayOk(d.dueDay) ? "Dias devem ficar entre 1 e 31" : null

  async function submit() {
    if (error) return
    setSaving(true)
    try {
      await saveCard(id, { ...d, name: d.name.trim(), institution: d.institution?.trim() || undefined, limitCents: d.limitCents || undefined })
      toast.success(id ? "Cartão atualizado" : "Cartão criado")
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
      title={id ? "Editar cartão" : "Novo cartão"}
      footer={
        <>
          <Button variant="outline" size="lg" onClick={onClose}>Cancelar</Button>
          <Button size="lg" disabled={saving || !!error} onClick={submit}>Salvar</Button>
        </>
      }
    >
      <div className="space-y-4 pt-2">
        <Field label="Nome"><Input value={d.name} onChange={(e) => set("name", e.target.value)} placeholder="Ex.: Nubank Roxinho" autoFocus /></Field>
        <FormGrid>
          <Field label="Instituição"><Input value={d.institution ?? ""} onChange={(e) => set("institution", e.target.value)} /></Field>
          <Field label="Limite"><MoneyInput value={d.limitCents ?? null} onChange={(c) => set("limitCents", c ?? undefined)} /></Field>
          <Field label="Dia do fechamento">
            <Input type="number" inputMode="numeric" min={1} max={31} value={d.closingDay} onChange={(e) => set("closingDay", Number(e.target.value))} />
          </Field>
          <Field label="Dia do vencimento">
            <Input type="number" inputMode="numeric" min={1} max={31} value={d.dueDay} onChange={(e) => set("dueDay", Number(e.target.value))} />
          </Field>
        </FormGrid>
        <Field label="Conta de pagamento">
          <NativeSelect value={d.paymentAccountId ?? ""} onChange={(e) => set("paymentAccountId", e.target.value || null)}>
            <option value="">Nenhuma</option>
            {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </NativeSelect>
        </Field>
        <Field label="Titular">
          <NativeSelect value={d.entityId} onChange={(e) => set("entityId", e.target.value)}>
            {entities.map((en) => <option key={en.id} value={en.id}>{entityName(en.id) || en.name}</option>)}
          </NativeSelect>
        </Field>
      </div>
    </Sheet>
  )
}
