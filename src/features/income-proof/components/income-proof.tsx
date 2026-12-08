"use client"

import { useLiveQuery } from "dexie-react-hooks"
import Link from "next/link"
import * as React from "react"
import { CheckCircle2, CircleAlert, CircleDashed, Info, PackageOpen, Plus, TrendingUp } from "lucide-react"
import { toast } from "sonner"
import { db } from "@/db/database"
import type { DocumentRecord, Transaction } from "@/db/types"
import { useConfirm } from "@/components/common/confirm"
import { PageHeader, Panel, Pill, ProgressBar, Segmented, Stat } from "@/components/common/page"
import { Button, buttonVariants } from "@/components/ui/button"
import { formatMonthShort, monthRange, todayISO } from "@/lib/dates"
import { formatMoney } from "@/lib/money"
import { cn, downloadBlob, formatBytes } from "@/lib/utils"
import { DOC_TYPE_BY_ID } from "@/db/catalog"
import {
  evaluateChecklist,
  periodMonths,
  progress,
  summarizeIncome,
  PERIOD_OPTIONS,
  type ItemResult,
  type ItemStatus,
  type PeriodSize,
} from "../checklist"
import { buildProofZip } from "../export"

const STATUS: Record<ItemStatus, { label: string; tone: "income" | "warning" | "neutral"; icon: typeof CheckCircle2 }> = {
  completo: { label: "Completo", tone: "income", icon: CheckCircle2 },
  parcial: { label: "Parcial", tone: "warning", icon: CircleAlert },
  ausente: { label: "Ausente", tone: "neutral", icon: CircleDashed },
}

export function IncomeProof() {
  const confirm = useConfirm()
  const [size, setSize] = React.useState<PeriodSize>(6)
  const [excluded, setExcluded] = React.useState<Set<string>>(new Set())
  const [exporting, setExporting] = React.useState(false)
  const today = todayISO()

  const months = React.useMemo(() => periodMonths(today, size), [today, size])
  const docs = useLiveQuery(() => db.documents.toArray(), [], [] as DocumentRecord[])
  const txs = useLiveQuery(
    () =>
      db.transactions
        .where("date")
        .between(monthRange(months[0]).start, monthRange(months[months.length - 1]).end, true, true)
        .toArray(),
    [months],
    [] as Transaction[],
  )

  const results = React.useMemo(() => evaluateChecklist(docs, months, today), [docs, months, today])
  const income = React.useMemo(() => summarizeIncome(txs, months), [txs, months])
  const prog = progress(results)
  const selected = React.useMemo(() => {
    const ids = new Set<string>()
    for (const r of results) for (const d of r.documents) if (!excluded.has(d.id)) ids.add(d.id)
    return ids
  }, [results, excluded])

  const toggle = (id: string) =>
    setExcluded((cur) => {
      const n = new Set(cur)
      if (n.has(id)) n.delete(id)
      else n.add(id)
      return n
    })

  const doExport = async () => {
    if (selected.size === 0) {
      toast.info("Nenhum documento selecionado para o pacote.")
      return
    }
    const ok = await confirm({
      title: "Exportar pacote?",
      description:
        "O ZIP NÃO é criptografado e serve para envio manual. Guarde-o em local seguro e apague depois de enviar.",
      confirmLabel: "Gerar ZIP",
    })
    if (!ok) return
    setExporting(true)
    try {
      const { blob, fileCount } = await buildProofZip({ results, months, income, selectedDocIds: selected })
      downloadBlob(blob, `comprovacao-de-renda-${today}.zip`)
      toast.success(`Pacote gerado: ${fileCount} arquivos, ${formatBytes(blob.size)}.`)
    } catch {
      toast.error("Não foi possível gerar o pacote (memória ou espaço insuficientes?).")
    } finally {
      setExporting(false)
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Comprovação de renda"
        description="Reúna os documentos que bancos e financiadoras costumam pedir de quem é PJ/MEI."
        actions={
          <Button size="lg" onClick={doExport} disabled={exporting}>
            <PackageOpen /> {exporting ? "Gerando..." : "Exportar pacote"}
          </Button>
        }
      />

      <div className="flex flex-wrap items-center gap-3">
        <Segmented
          value={String(size) as "3" | "6" | "12"}
          onChange={(v) => setSize(Number(v) as PeriodSize)}
          options={PERIOD_OPTIONS.map((n) => ({ value: String(n) as "3" | "6" | "12", label: `${n} meses` }))}
        />
        <span className="text-xs text-muted-foreground">
          {formatMonthShort(months[0])} a {formatMonthShort(months[months.length - 1])}
        </span>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Stat label="Recebimentos no período" value={formatMoney(income.totalCents)} icon={TrendingUp} tone="income" />
        <Stat label="Média mensal" value={formatMoney(income.averageCents)} hint="Faturamento, pró-labore, lucros e salário" />
        <Stat
          label="Itens obrigatórios"
          value={`${prog.done} de ${prog.total}`}
          hint={<ProgressBar value={prog.done} max={prog.total} className="mt-2" />}
        />
      </div>

      <ul className="space-y-3">
        {results.map((r) => (
          <ItemCard key={r.item.id} r={r} excluded={excluded} onToggle={toggle} />
        ))}
      </ul>

      <p className="flex items-start gap-2 text-xs text-muted-foreground">
        <Info className="mt-0.5 size-3.5 shrink-0" strokeWidth={1.75} />
        Este checklist organiza documentos comumente solicitados; cada instituição define o que aceita. O Meu Bolso não
        garante aceitação nem emite documentos que exigem profissional habilitado.
      </p>
    </div>
  )
}

function ItemCard({ r, excluded, onToggle }: { r: ItemResult; excluded: Set<string>; onToggle: (id: string) => void }) {
  const s = STATUS[r.status]
  const Icon = s.icon
  return (
    <li>
      <Panel
        title={
          <span className="flex flex-wrap items-center gap-2">
            {r.item.label}
            {r.item.optional && <Pill>Opcional</Pill>}
          </span>
        }
        action={
          <Pill tone={s.tone}>
            <Icon className="size-3" strokeWidth={2} /> {s.label}
          </Pill>
        }
      >
        <div className="space-y-3">
          <p className="text-sm text-muted-foreground">{r.item.purpose}</p>
          {r.item.note && <p className="text-xs text-muted-foreground">{r.item.note}</p>}

          {r.missingMonths.length > 0 && r.status !== "ausente" && (
            <p className="text-xs">
              <span className="font-medium text-warning">Faltam: </span>
              {r.missingMonths.map(formatMonthShort).join(", ")}
            </p>
          )}
          {r.missingTypes.length > 0 && r.status === "parcial" && (
            <p className="text-xs">
              <span className="font-medium text-warning">Falta: </span>
              {r.missingTypes.map((t) => DOC_TYPE_BY_ID[t]?.label ?? t).join(", ")}
            </p>
          )}

          {r.documents.length > 0 && (
            <ul className="divide-y rounded-xl border">
              {r.documents.map((d) => (
                <li key={d.id} className="flex min-h-11 items-center gap-3 px-3">
                  <input
                    type="checkbox"
                    aria-label={`Incluir ${d.title} no pacote`}
                    className="size-5 shrink-0 accent-[var(--primary)]"
                    checked={!excluded.has(d.id)}
                    onChange={() => onToggle(d.id)}
                  />
                  <Link href={`/cofre/ver/?id=${d.id}`} className="min-w-0 flex-1 truncate py-2 text-sm hover:underline">
                    {d.title}
                  </Link>
                </li>
              ))}
            </ul>
          )}

          {r.status !== "completo" && (
            <Link href="/cofre/?novo=1" className={cn(buttonVariants({ variant: "outline", size: "sm" }))}>
              <Plus /> Adicionar
            </Link>
          )}
        </div>
      </Panel>
    </li>
  )
}
