"use client"

import * as React from "react"
import { useLiveQuery } from "dexie-react-hooks"
import { FileSignature, Plus } from "lucide-react"
import { toast } from "sonner"
import { useConfirm } from "@/components/common/confirm"
import { Checkbox, Field, FormGrid, MoneyInput, NativeSelect, Textarea } from "@/components/common/fields"
import { EmptyState, Money, PageHeader, Pill, Segmented } from "@/components/common/page"
import { Sheet } from "@/components/common/sheet"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { CONTRACT_KIND_LABEL } from "@/db/catalog"
import { db } from "@/db/database"
import { PF_ENTITY_ID, type Contract, type ContractKind } from "@/db/types"
import { formatDateBR, todayISO } from "@/lib/dates"
import type { Cents } from "@/lib/money"
import { LinkedDocuments } from "@/features/documents/components/linked-documents"
import { useEntities, useEntityName } from "@/features/shared/hooks"
import { CONTRACT_STATUS_LABEL, PERIODICITY_LABEL, contractStatus, noticeDeadline, type ContractStatus } from "../logic"
import { deleteContract, saveContract } from "../repo"

const TONE: Record<ContractStatus, "income" | "warning" | "neutral"> = {
  vigente: "income",
  vencendo: "warning",
  encerrado: "neutral",
}

type Filter = "todos" | ContractStatus

export function ContractsView() {
  const all = useLiveQuery(() => db.contracts.toArray(), [], [] as Contract[])
  const entityName = useEntityName()
  const today = todayISO()
  const [filter, setFilter] = React.useState<Filter>("todos")
  const [editing, setEditing] = React.useState<Contract | null>(null)
  const [creating, setCreating] = React.useState(false)

  const rows = React.useMemo(
    () =>
      all
        .filter((c) => !c.archivedAt)
        .map((c) => ({ c, status: contractStatus(c, today) }))
        .filter((r) => filter === "todos" || r.status === filter)
        .sort((a, b) => (a.c.endDate ?? "9999").localeCompare(b.c.endDate ?? "9999")),
    [all, filter, today],
  )

  return (
    <div className="space-y-6">
      <PageHeader
        title="Contratos"
        description="Acompanhe vigência, valores e prazos de aviso."
        actions={
          <Button onClick={() => setCreating(true)}>
            <Plus /> Novo contrato
          </Button>
        }
      />
      <div className="overflow-x-auto">
        <Segmented
          value={filter}
          onChange={setFilter}
          options={[
            { value: "todos", label: "Todos" },
            { value: "vigente", label: "Vigentes" },
            { value: "vencendo", label: "Vencendo" },
            { value: "encerrado", label: "Encerrados" },
          ]}
        />
      </div>
      {rows.length === 0 ? (
        <EmptyState
          icon={FileSignature}
          title="Nenhum contrato"
          description="Cadastre contratos de aluguel, serviços, seguros e outros. O fim da vigência (ou do aviso prévio) vira um prazo na agenda."
          action={<Button onClick={() => setCreating(true)}>Novo contrato</Button>}
        />
      ) : (
        <ul className="space-y-2">
          {rows.map(({ c, status }) => (
            <li key={c.id}>
              <button
                type="button"
                onClick={() => setEditing(c)}
                className="flex min-h-14 w-full items-start justify-between gap-3 rounded-xl border bg-card p-3 text-left hover:bg-muted/50"
              >
                <span className="min-w-0 space-y-1">
                  <span className="block truncate text-sm font-medium">{c.title}</span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {c.counterparty} · {CONTRACT_KIND_LABEL[c.kind]} · {entityName(c.entityId) || "Pessoa física"}
                  </span>
                  <span className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                    <Pill tone={TONE[status]}>{CONTRACT_STATUS_LABEL[status]}</Pill>
                    {c.endDate ? `até ${formatDateBR(c.endDate)}` : "sem data de fim"}
                    {c.autoRenew && <Pill tone="info">Renova sozinho</Pill>}
                    {noticeDeadline(c) && status !== "encerrado" && <span>aviso até {formatDateBR(noticeDeadline(c))}</span>}
                  </span>
                </span>
                {c.valueCents ? (
                  <span className="shrink-0 text-right text-sm">
                    <Money cents={c.valueCents} className="font-medium" />
                    {c.periodicity && <span className="block text-xs text-muted-foreground">{PERIODICITY_LABEL[c.periodicity]}</span>}
                  </span>
                ) : null}
              </button>
            </li>
          ))}
        </ul>
      )}
      <ContractForm
        open={creating || !!editing}
        contract={editing}
        onClose={() => {
          setCreating(false)
          setEditing(null)
        }}
      />
    </div>
  )
}

function ContractForm({ open, contract, onClose }: { open: boolean; contract: Contract | null; onClose: () => void }) {
  if (!open) return null
  return <ContractFormInner key={contract?.id ?? "novo"} contract={contract} onClose={onClose} />
}

function ContractFormInner({ contract, onClose }: { contract: Contract | null; onClose: () => void }) {
  const confirm = useConfirm()
  const entities = useEntities()
  const entityName = useEntityName()
  const [entityId, setEntityId] = React.useState(contract?.entityId ?? PF_ENTITY_ID)
  const [title, setTitle] = React.useState(contract?.title ?? "")
  const [party, setParty] = React.useState(contract?.counterparty ?? "")
  const [kind, setKind] = React.useState<ContractKind>(contract?.kind ?? "prestacao_servicos")
  const [start, setStart] = React.useState(contract?.startDate ?? todayISO())
  const [end, setEnd] = React.useState(contract?.endDate ?? "")
  const [value, setValue] = React.useState<Cents | null>(contract?.valueCents ?? null)
  const [period, setPeriod] = React.useState<"" | "mensal" | "anual" | "unico">(contract?.periodicity ?? "")
  const [auto, setAuto] = React.useState(contract?.autoRenew ?? false)
  const [notice, setNotice] = React.useState(contract?.noticeDays ? String(contract.noticeDays) : "")
  const [notes, setNotes] = React.useState(contract?.notes ?? "")
  const [busy, setBusy] = React.useState(false)

  async function save() {
    if (!title.trim()) return toast.error("Informe o título.")
    if (!party.trim()) return toast.error("Informe a outra parte do contrato.")
    if (!start) return toast.error("Informe a data de início.")
    if (end && end < start) return toast.error("O fim não pode ser anterior ao início.")
    const noticeDays = notice ? Math.max(0, Math.trunc(Number(notice))) : null
    if (notice && !Number.isFinite(noticeDays)) return toast.error("Aviso prévio inválido.")
    setBusy(true)
    try {
      await saveContract(
        {
          entityId,
          title: title.trim(),
          counterparty: party.trim(),
          kind,
          startDate: start,
          endDate: end || null,
          valueCents: value,
          periodicity: period || null,
          autoRenew: auto,
          noticeDays: noticeDays || null,
          notes: notes.trim() || undefined,
        },
        contract?.id,
      )
      toast.success("Contrato salvo.")
      onClose()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível salvar.")
    } finally {
      setBusy(false)
    }
  }

  async function remove() {
    if (!contract) return
    if (!(await confirm({ title: "Excluir contrato?", description: contract.title, confirmLabel: "Excluir", destructive: true }))) return
    await deleteContract(contract.id)
    toast.success("Contrato excluído.")
    onClose()
  }

  return (
    <Sheet
      open
      onOpenChange={(v) => !v && onClose()}
      title={contract ? "Editar contrato" : "Novo contrato"}
      size="lg"
      footer={
        <>
          {contract && (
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
        <Field label="Título">
          <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Ex.: Aluguel do apartamento" autoFocus />
        </Field>
        <FormGrid>
          <Field label="Outra parte">
            <Input value={party} onChange={(e) => setParty(e.target.value)} placeholder="Cliente, locador, seguradora…" />
          </Field>
          <Field label="Tipo">
            <NativeSelect value={kind} onChange={(e) => setKind(e.target.value as ContractKind)}>
              {Object.entries(CONTRACT_KIND_LABEL).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </NativeSelect>
          </Field>
        </FormGrid>
        <Field label="Titular">
          <NativeSelect value={entityId} onChange={(e) => setEntityId(e.target.value)}>
            {entities.map((e) => (
              <option key={e.id} value={e.id}>
                {e.type === "pf" ? "Pessoa física" : entityName(e.id) || e.name}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <FormGrid>
          <Field label="Início">
            <Input type="date" value={start} onChange={(e) => setStart(e.target.value)} />
          </Field>
          <Field label="Fim (opcional)">
            <Input type="date" value={end} onChange={(e) => setEnd(e.target.value)} />
          </Field>
        </FormGrid>
        <FormGrid>
          <Field label="Valor (opcional)">
            <MoneyInput value={value} onChange={setValue} />
          </Field>
          <Field label="Periodicidade">
            <NativeSelect value={period} onChange={(e) => setPeriod(e.target.value as typeof period)}>
              <option value="">Não informada</option>
              <option value="mensal">Mensal</option>
              <option value="anual">Anual</option>
              <option value="unico">Valor único</option>
            </NativeSelect>
          </Field>
        </FormGrid>
        <Field label="Aviso prévio (dias)" hint="A agenda avisa nessa antecedência do fim do contrato.">
          <Input inputMode="numeric" value={notice} onChange={(e) => setNotice(e.target.value.replace(/\D/g, ""))} />
        </Field>
        <Checkbox checked={auto} onChange={setAuto} label="Renovação automática" description="O contrato renova sozinho se ninguém avisar no prazo." />
        <Field label="Notas (opcional)">
          <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} />
        </Field>
        {contract && <LinkedDocuments targetType="contract" targetId={contract.id} />}
      </div>
    </Sheet>
  )
}
