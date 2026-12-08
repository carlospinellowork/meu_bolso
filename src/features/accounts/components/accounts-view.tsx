"use client"

import * as React from "react"
import { useLiveQuery } from "dexie-react-hooks"
import { toast } from "sonner"
import { Archive, ArchiveRestore, Landmark, Pencil, Plus, Trash2, Wallet } from "lucide-react"
import { db } from "@/db/database"
import { ACCOUNT_KIND_LABEL } from "@/db/catalog"
import { PF_ENTITY_ID, type Account, type AccountKind, type CardStatement, type Transaction } from "@/db/types"
import { EmptyState, Money, PageHeader, Panel, Pill, Stat } from "@/components/common/page"
import { Checkbox, Field, FormGrid, MoneyInput, NativeSelect } from "@/components/common/fields"
import { Sheet } from "@/components/common/sheet"
import { useConfirm } from "@/components/common/confirm"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { useEntities, useEntityName } from "@/features/shared/hooks"
import { LinkedDocuments } from "@/features/documents/components/linked-documents"
import { formatDateShort, todayISO } from "@/lib/dates"
import { accountBalances, recentForAccount, signedForAccount } from "../logic"
import { accountUsage, deleteAccount, saveAccount, setAccountArchived, type AccountDraft } from "../repo"

const EMPTY: Transaction[] = []
const EMPTY_ST: CardStatement[] = []

function emptyDraft(): AccountDraft {
  return { entityId: PF_ENTITY_ID, name: "", institution: "", kind: "corrente", openingBalanceCents: 0, openingDate: todayISO(), color: undefined }
}

export function AccountsView() {
  const accounts = useLiveQuery(() => db.accounts.toArray(), [])
  const txs = useLiveQuery(() => db.transactions.toArray(), [], EMPTY)
  const statements = useLiveQuery(() => db.cardStatements.toArray(), [], EMPTY_ST)
  const entityName = useEntityName()
  const confirm = useConfirm()
  const [showArchived, setShowArchived] = React.useState(false)
  const [editing, setEditing] = React.useState<{ id: string | null; draft: AccountDraft } | null>(null)

  const sorted = React.useMemo(
    () => (accounts ?? []).slice().sort((a, b) => a.name.localeCompare(b.name, "pt-BR")),
    [accounts],
  )
  const active = sorted.filter((a) => !a.archivedAt)
  const archived = sorted.filter((a) => a.archivedAt)
  const { byId, total } = React.useMemo(() => accountBalances(active, txs, statements), [active, txs, statements])

  const openNew = () => setEditing({ id: null, draft: emptyDraft() })
  const openEdit = (a: Account) =>
    setEditing({
      id: a.id,
      draft: {
        entityId: a.entityId, name: a.name, institution: a.institution ?? "", kind: a.kind,
        openingBalanceCents: a.openingBalanceCents, openingDate: a.openingDate, color: a.color,
      },
    })

  async function remove(a: Account) {
    const used = await accountUsage(a.id)
    if (used > 0) {
      toast.error(`Esta conta tem ${used} lançamento(s)/cartão(ões) ligados. Arquive em vez de excluir.`)
      return
    }
    if (await confirm({ title: "Excluir conta?", description: `"${a.name}" será removida.`, confirmLabel: "Excluir", destructive: true })) {
      try {
        await deleteAccount(a.id)
        toast.success("Conta excluída")
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "Não foi possível excluir")
      }
    }
  }

  async function toggleArchive(a: Account) {
    try {
      await setAccountArchived(a.id, !a.archivedAt)
      toast.success(a.archivedAt ? "Conta reativada" : "Conta arquivada")
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível atualizar")
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Contas"
        description="Saldos calculados a partir do saldo inicial e dos lançamentos."
        actions={<Button onClick={openNew}><Plus /> Nova conta</Button>}
      />

      {accounts && active.length > 0 && (
        <Stat label="Saldo total" icon={Wallet} tone="primary" value={<Money cents={total} tone={total < 0 ? "expense" : "neutral"} />} hint={`${active.length} conta(s) ativa(s)`} />
      )}

      {accounts && active.length === 0 ? (
        <EmptyState
          icon={Landmark}
          title="Nenhuma conta cadastrada"
          description="Cadastre suas contas para acompanhar saldos e lançar movimentações."
          action={<Button onClick={openNew}><Plus /> Nova conta</Button>}
        />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2 2xl:grid-cols-3">
          {active.map((a) => (
            <AccountCard key={a.id} account={a} balance={byId.get(a.id) ?? 0} txs={txs} entity={entityName(a.entityId)} onEdit={() => openEdit(a)} onArchive={() => toggleArchive(a)} onDelete={() => remove(a)} />
          ))}
        </div>
      )}

      {archived.length > 0 && (
        <div className="space-y-3">
          <Button variant="ghost" size="sm" onClick={() => setShowArchived((v) => !v)}>
            {showArchived ? "Ocultar" : "Mostrar"} arquivadas ({archived.length})
          </Button>
          {showArchived && (
            <div className="grid gap-2 md:grid-cols-2">
              {archived.map((a) => (
                <div key={a.id} className="flex min-h-14 items-center justify-between gap-3 rounded-2xl border bg-card px-4 py-2 text-muted-foreground">
                  <span className="truncate text-sm">{a.name}</span>
                  <Button variant="ghost" size="sm" onClick={() => toggleArchive(a)}><ArchiveRestore /> Reativar</Button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {editing && <AccountSheet key={editing.id ?? "new"} id={editing.id} initial={editing.draft} onClose={() => setEditing(null)} />}
    </div>
  )
}

function AccountCard({
  account, balance, txs, entity, onEdit, onArchive, onDelete,
}: {
  account: Account
  balance: number
  txs: Transaction[]
  entity: string
  onEdit: () => void
  onArchive: () => void
  onDelete: () => void
}) {
  const recent = React.useMemo(() => recentForAccount(txs, account.id, 5), [txs, account.id])
  return (
    <Panel
      title={
        <span className="flex items-center gap-2">
          {account.color && <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: account.color }} />}
          <span className="truncate">{account.name}</span>
        </span>
      }
      description={[account.institution, ACCOUNT_KIND_LABEL[account.kind]].filter(Boolean).join(" · ")}
      action={<Pill tone={account.entityId === PF_ENTITY_ID ? "neutral" : "info"}>{entity || "Pessoa física"}</Pill>}
    >
      <div className="space-y-4">
        <div>
          <p className="text-xs text-muted-foreground">Saldo atual</p>
          <Money cents={balance} tone={balance < 0 ? "expense" : "neutral"} className="text-2xl font-semibold tracking-tight" />
        </div>
        <div>
          <p className="mb-1 text-xs font-medium text-muted-foreground">Últimos lançamentos</p>
          {recent.length === 0 ? (
            <p className="py-2 text-sm text-muted-foreground">Sem lançamentos.</p>
          ) : (
            <ul className="divide-y">
              {recent.map((t) => {
                const v = signedForAccount(t, account.id)
                return (
                  <li key={t.id} className="flex min-h-11 items-center justify-between gap-3 py-1.5 text-sm">
                    <span className="min-w-0">
                      <span className="block truncate">{t.type === "transfer" ? `Transferência · ${t.description}` : t.description}</span>
                      <span className="text-xs text-muted-foreground">
                        {formatDateShort(t.date)}{t.status === "planned" ? " · previsto" : ""}
                      </span>
                    </span>
                    <Money cents={v} signed tone={v < 0 ? "expense" : "income"} />
                  </li>
                )
              })}
            </ul>
          )}
        </div>
        <LinkedDocuments targetType="account" targetId={account.id} />
        <div className="flex flex-wrap gap-2 border-t pt-3">
          <Button variant="outline" size="sm" onClick={onEdit}><Pencil /> Editar</Button>
          <Button variant="ghost" size="sm" onClick={onArchive}><Archive /> Arquivar</Button>
          <Button variant="ghost" size="sm" className="text-destructive" onClick={onDelete}><Trash2 /> Excluir</Button>
        </div>
      </div>
    </Panel>
  )
}

function AccountSheet({ id, initial, onClose }: { id: string | null; initial: AccountDraft; onClose: () => void }) {
  const [d, setD] = React.useState<AccountDraft>(initial)
  const [useColor, setUseColor] = React.useState(!!initial.color)
  const [saving, setSaving] = React.useState(false)
  const entities = useEntities()
  const entityName = useEntityName()
  const set = <K extends keyof AccountDraft>(k: K, v: AccountDraft[K]) => setD((p) => ({ ...p, [k]: v }))
  const nameError = !d.name.trim() ? "Informe o nome" : null

  async function submit() {
    if (nameError) return
    setSaving(true)
    try {
      await saveAccount(id, {
        ...d,
        name: d.name.trim(),
        institution: d.institution?.trim() || undefined,
        color: useColor ? d.color || "#5048E5" : undefined,
      })
      toast.success(id ? "Conta atualizada" : "Conta criada")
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
      title={id ? "Editar conta" : "Nova conta"}
      footer={
        <>
          <Button variant="outline" size="lg" onClick={onClose}>Cancelar</Button>
          <Button size="lg" disabled={saving || !!nameError} onClick={submit}>Salvar</Button>
        </>
      }
    >
      <div className="space-y-4 pt-2">
        <Field label="Nome" htmlFor="acc-name">
          <Input id="acc-name" value={d.name} onChange={(e) => set("name", e.target.value)} placeholder="Ex.: Nubank" autoFocus />
        </Field>
        <FormGrid>
          <Field label="Instituição">
            <Input value={d.institution ?? ""} onChange={(e) => set("institution", e.target.value)} />
          </Field>
          <Field label="Tipo">
            <NativeSelect value={d.kind} onChange={(e) => set("kind", e.target.value as AccountKind)}>
              {Object.entries(ACCOUNT_KIND_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </NativeSelect>
          </Field>
          <Field label="Saldo inicial">
            <MoneyInput value={d.openingBalanceCents} onChange={(c) => set("openingBalanceCents", c ?? 0)} />
          </Field>
          <Field label="Data do saldo inicial" hint="Lançamentos anteriores a esta data são ignorados.">
            <Input type="date" value={d.openingDate} onChange={(e) => set("openingDate", e.target.value)} />
          </Field>
        </FormGrid>
        <Field label="Titular">
          <NativeSelect value={d.entityId} onChange={(e) => set("entityId", e.target.value)}>
            {entities.map((en) => <option key={en.id} value={en.id}>{entityName(en.id) || en.name}</option>)}
          </NativeSelect>
        </Field>
        <Checkbox checked={useColor} onChange={setUseColor} label="Usar cor de identificação" />
        {useColor && <Input type="color" className="h-11 w-20 p-1" value={d.color || "#5048E5"} onChange={(e) => set("color", e.target.value)} />}
      </div>
    </Sheet>
  )
}
