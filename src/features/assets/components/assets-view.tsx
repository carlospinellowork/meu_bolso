"use client"

import * as React from "react"
import { useLiveQuery } from "dexie-react-hooks"
import { toast } from "sonner"
import { Gem, Pencil, Plus, Trash2 } from "lucide-react"
import { db } from "@/db/database"
import { ASSET_KIND_LABEL } from "@/db/catalog"
import { PF_ENTITY_ID, type Asset, type AssetKind, type CardStatement, type Transaction } from "@/db/types"
import { EmptyState, Money, PageHeader, Panel, Pill, Stat } from "@/components/common/page"
import { Field, FormGrid, MoneyInput, NativeSelect, Textarea } from "@/components/common/fields"
import { Sheet } from "@/components/common/sheet"
import { useConfirm } from "@/components/common/confirm"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { useEntities, useEntityName } from "@/features/shared/hooks"
import { LinkedDocuments } from "@/features/documents/components/linked-documents"
import { formatDateBR, todayISO } from "@/lib/dates"
import { computeNetWorth } from "../logic"
import { deleteAsset, saveAsset, type AssetDraft } from "../repo"

const EMPTY_TX: Transaction[] = []
const EMPTY_ST: CardStatement[] = []

function emptyDraft(): AssetDraft {
  return { entityId: PF_ENTITY_ID, kind: "imovel", name: "", valueCents: 0, valuedAt: todayISO(), acquiredAt: null, acquisitionCents: null, notes: "" }
}

export function AssetsView() {
  const assets = useLiveQuery(() => db.assets.toArray(), [])
  const accounts = useLiveQuery(() => db.accounts.toArray(), [], [])
  const debts = useLiveQuery(() => db.debts.toArray(), [], [])
  const txs = useLiveQuery(() => db.transactions.toArray(), [], EMPTY_TX)
  const statements = useLiveQuery(() => db.cardStatements.toArray(), [], EMPTY_ST)
  const entityName = useEntityName()
  const confirm = useConfirm()
  const [editing, setEditing] = React.useState<{ id: string | null; draft: AssetDraft } | null>(null)

  const list = React.useMemo(
    () => (assets ?? []).filter((a) => !a.archivedAt).sort((a, b) => b.valueCents - a.valueCents),
    [assets],
  )
  const nw = React.useMemo(() => computeNetWorth(assets ?? [], accounts, txs, statements, debts), [assets, accounts, txs, statements, debts])
  const maxBar = Math.max(1, ...nw.byKind.map((k) => Math.abs(k.cents)))
  const kindLabel = (k: string) => (k === "contas" ? "Saldo em contas" : ASSET_KIND_LABEL[k as AssetKind])

  const openNew = () => setEditing({ id: null, draft: emptyDraft() })
  const openEdit = (a: Asset) =>
    setEditing({
      id: a.id,
      draft: {
        entityId: a.entityId, kind: a.kind, name: a.name, valueCents: a.valueCents, valuedAt: a.valuedAt,
        acquiredAt: a.acquiredAt ?? null, acquisitionCents: a.acquisitionCents ?? null, notes: a.notes ?? "",
      },
    })

  async function remove(a: Asset) {
    if (!(await confirm({ title: "Excluir bem?", description: `"${a.name}" será removido (documentos continuam no cofre).`, confirmLabel: "Excluir", destructive: true }))) return
    try {
      await deleteAsset(a.id)
      toast.success("Bem excluído")
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível excluir")
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Patrimônio"
        description="Bens, saldos em conta e dívidas num só número."
        actions={<Button onClick={openNew}><Plus /> Novo bem</Button>}
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Patrimônio líquido" tone="primary" className="sm:col-span-2 lg:col-span-1" value={<Money cents={nw.netCents} tone={nw.netCents < 0 ? "expense" : "neutral"} />} />
        <Stat label="Bens" value={<Money cents={nw.assetsCents} />} />
        <Stat label="Saldo em contas" value={<Money cents={nw.accountsCents} />} />
        <Stat label="Dívidas" value={<Money cents={nw.debtsCents} tone={nw.debtsCents > 0 ? "expense" : "neutral"} />} />
      </div>

      {nw.byKind.length > 0 && (
        <Panel title="Composição" description="Bens por tipo e saldo em contas">
          <ul className="space-y-3">
            {nw.byKind.map((k) => (
              <li key={k.key} className="space-y-1">
                <div className="flex items-baseline justify-between gap-3 text-sm">
                  <span>{kindLabel(k.key)}</span>
                  <Money cents={k.cents} className="text-muted-foreground" />
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                  <div className={k.cents < 0 ? "h-full rounded-full bg-expense" : "h-full rounded-full bg-primary"} style={{ width: `${(Math.abs(k.cents) / maxBar) * 100}%` }} />
                </div>
              </li>
            ))}
            {nw.debtsCents > 0 && (
              <li className="space-y-1">
                <div className="flex items-baseline justify-between gap-3 text-sm">
                  <span>Dívidas</span>
                  <Money cents={-nw.debtsCents} tone="expense" />
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                  <div className="h-full rounded-full bg-expense" style={{ width: `${Math.min(100, (nw.debtsCents / maxBar) * 100)}%` }} />
                </div>
              </li>
            )}
          </ul>
        </Panel>
      )}

      {assets && list.length === 0 ? (
        <EmptyState
          icon={Gem}
          title="Nenhum bem cadastrado"
          description="Cadastre imóveis, veículos, investimentos e participações para ver seu patrimônio."
          action={<Button onClick={openNew}><Plus /> Novo bem</Button>}
        />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2 2xl:grid-cols-3">
          {list.map((a) => (
            <Panel
              key={a.id}
              title={a.name}
              description={`${ASSET_KIND_LABEL[a.kind]} · avaliado em ${formatDateBR(a.valuedAt)}`}
              action={<Pill tone={a.entityId === PF_ENTITY_ID ? "neutral" : "info"}>{entityName(a.entityId) || "Pessoa física"}</Pill>}
            >
              <div className="space-y-3">
                <Money cents={a.valueCents} className="text-2xl font-semibold tracking-tight" />
                {a.acquiredAt && (
                  <p className="text-xs text-muted-foreground">
                    Adquirido em {formatDateBR(a.acquiredAt)}
                    {a.acquisitionCents ? <> por <Money cents={a.acquisitionCents} /></> : null}
                  </p>
                )}
                {a.notes && <p className="text-sm text-muted-foreground">{a.notes}</p>}
                <LinkedDocuments targetType="asset" targetId={a.id} />
                <div className="flex gap-2 border-t pt-3">
                  <Button variant="outline" size="sm" onClick={() => openEdit(a)}><Pencil /> Editar</Button>
                  <Button variant="ghost" size="sm" className="text-destructive" onClick={() => remove(a)}><Trash2 /> Excluir</Button>
                </div>
              </div>
            </Panel>
          ))}
        </div>
      )}

      {editing && <AssetSheet key={editing.id ?? "new"} id={editing.id} initial={editing.draft} onClose={() => setEditing(null)} />}
    </div>
  )
}

function AssetSheet({ id, initial, onClose }: { id: string | null; initial: AssetDraft; onClose: () => void }) {
  const [d, setD] = React.useState<AssetDraft>(initial)
  const [saving, setSaving] = React.useState(false)
  const entities = useEntities()
  const entityName = useEntityName()
  const set = <K extends keyof AssetDraft>(k: K, v: AssetDraft[K]) => setD((p) => ({ ...p, [k]: v }))
  const error = !d.name.trim() ? "Informe o nome" : null

  async function submit() {
    if (error) return
    setSaving(true)
    try {
      await saveAsset(id, { ...d, name: d.name.trim(), acquiredAt: d.acquiredAt || null, acquisitionCents: d.acquisitionCents || null, notes: d.notes?.trim() || undefined })
      toast.success(id ? "Bem atualizado" : "Bem criado")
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
      title={id ? "Editar bem" : "Novo bem"}
      footer={
        <>
          <Button variant="outline" size="lg" onClick={onClose}>Cancelar</Button>
          <Button size="lg" disabled={saving || !!error} onClick={submit}>Salvar</Button>
        </>
      }
    >
      <div className="space-y-4 pt-2">
        <Field label="Nome"><Input value={d.name} onChange={(e) => set("name", e.target.value)} placeholder="Ex.: Apartamento, Corolla 2020" autoFocus /></Field>
        <FormGrid>
          <Field label="Tipo">
            <NativeSelect value={d.kind} onChange={(e) => set("kind", e.target.value as AssetKind)}>
              {Object.entries(ASSET_KIND_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </NativeSelect>
          </Field>
          <Field label="Titular">
            <NativeSelect value={d.entityId} onChange={(e) => set("entityId", e.target.value)}>
              {entities.map((en) => <option key={en.id} value={en.id}>{entityName(en.id) || en.name}</option>)}
            </NativeSelect>
          </Field>
          <Field label="Valor atual"><MoneyInput value={d.valueCents} onChange={(c) => set("valueCents", c ?? 0)} /></Field>
          <Field label="Data da avaliação"><Input type="date" value={d.valuedAt} onChange={(e) => set("valuedAt", e.target.value)} /></Field>
          <Field label="Data de aquisição (opcional)"><Input type="date" value={d.acquiredAt ?? ""} onChange={(e) => set("acquiredAt", e.target.value || null)} /></Field>
          <Field label="Valor de aquisição (opcional)"><MoneyInput value={d.acquisitionCents ?? null} onChange={(c) => set("acquisitionCents", c)} /></Field>
        </FormGrid>
        <Field label="Observações"><Textarea value={d.notes ?? ""} onChange={(e) => set("notes", e.target.value)} /></Field>
      </div>
    </Sheet>
  )
}
