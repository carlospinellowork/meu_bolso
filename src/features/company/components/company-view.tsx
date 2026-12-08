"use client"

import * as React from "react"
import Link from "next/link"
import { Banknote, Building2, HandCoins, Pencil, Receipt, TrendingDown, Wallet } from "lucide-react"
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
import { EmptyState, PageHeader, Panel, Pill, ProgressBar, Stat } from "@/components/common/page"
import { Button, buttonVariants } from "@/components/ui/button"
import { formatCNPJ } from "@/lib/utils"
import { formatDateBR, formatRelativeDays, todayISO, diffDays } from "@/lib/dates"
import { formatMoney, formatMoneyCompact } from "@/lib/money"
import { OBLIGATION_KIND_LABEL } from "@/db/catalog"
import { db } from "@/db/database"
import { useLiveQuery } from "dexie-react-hooks"
import type { Obligation } from "@/db/types"
import { LinkedDocuments } from "@/features/documents/components/linked-documents"
import { ProvenanceBadge } from "@/features/obligations/components/provenance-badge"
import { useUpcomingObligations } from "@/features/obligations/hooks"
import { useMainCompany } from "@/features/shared/hooks"
import { getMeiAnnualLimit } from "@/rules/fiscal"
import { useTransactionsSince } from "../hooks"
import { companyDisplayName, dasMonthGrid, limitStatus, meiLimitForYear, pjYearSummary, revenueByMonth } from "../logic"
import { CompanyForm, REGIME_LABEL, SITUACAO_LABEL } from "./company-form"
import { DasGrid } from "./das-grid"
import { PayoutSheet, RevenueSheet } from "./quick-actions"

const MONTHS = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"]

export function CompanyView() {
  const company = useMainCompany()
  const [editing, setEditing] = React.useState(false)
  const [sheet, setSheet] = React.useState<"receita" | "retirada" | null>(null)

  if (!company) {
    return (
      <div className="space-y-6">
        <PageHeader title="Empresa" description="Seu MEI: faturamento, DAS e prazos." />
        <EmptyState
          icon={Building2}
          title="Nenhuma empresa cadastrada"
          description="Cadastre seu MEI para acompanhar o faturamento contra o limite anual, o DAS mensal e os prazos fiscais."
          action={<Button onClick={() => setEditing(true)}>Cadastrar empresa</Button>}
        />
        <CompanyForm open={editing} onClose={() => setEditing(false)} />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={companyDisplayName(company)}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <span className="tabular">{formatCNPJ(company.cnpj)}</span>
            <Pill tone="primary">{REGIME_LABEL[company.regime]}</Pill>
            <Pill tone={company.situacao === "ativa" ? "income" : "warning"}>{SITUACAO_LABEL[company.situacao]}</Pill>
          </span>
        }
        actions={
          <>
            <Link href="/empresa/notas/" className={buttonVariants({ variant: "outline" })}>
              <Receipt /> Notas fiscais
            </Link>
            <Button variant="outline" onClick={() => setEditing(true)}>
              <Pencil /> Editar
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <Button size="lg" onClick={() => setSheet("receita")}>
          <Banknote /> Registrar faturamento
        </Button>
        <Button size="lg" variant="outline" onClick={() => setSheet("retirada")}>
          <HandCoins /> Pró-labore / distribuição de lucros
        </Button>
      </div>

      <Overview companyId={company.id} entityId={company.entityId} regime={company.regime} abertura={company.abertura} />

      <CompanyDetails company={company} />

      <LinkedDocuments targetType="company" targetId={company.id} />

      <CompanyForm open={editing} company={company} onClose={() => setEditing(false)} />
      <RevenueSheet open={sheet === "receita"} company={company} onClose={() => setSheet(null)} />
      <PayoutSheet open={sheet === "retirada"} company={company} onClose={() => setSheet(null)} />
    </div>
  )
}

function CompanyDetails({ company }: { company: NonNullable<ReturnType<typeof useMainCompany>> }) {
  const rows: [string, string | undefined][] = [
    ["Razão social", company.razaoSocial],
    ["CNAE principal", company.cnaePrincipal],
    ["CNAEs secundários", company.cnaesSecundarios?.join(" · ") || undefined],
    ["Abertura", company.abertura ? formatDateBR(company.abertura) : undefined],
    ["Município / UF", [company.municipio, company.uf].filter(Boolean).join(" / ") || undefined],
    ["Inscrição municipal", company.inscricaoMunicipal],
    ["DAS mensal", company.dasMonthlyCents ? formatMoney(company.dasMonthlyCents) : undefined],
  ]
  return (
    <Panel title="Dados cadastrais">
      <dl className="grid grid-cols-1 gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
        {rows
          .filter(([, v]) => v)
          .map(([k, v]) => (
            <div key={k}>
              <dt className="text-xs text-muted-foreground">{k}</dt>
              <dd className="font-medium">{v}</dd>
            </div>
          ))}
      </dl>
    </Panel>
  )
}

function Overview({
  companyId,
  entityId,
  regime,
  abertura,
}: {
  companyId: string
  entityId: string
  regime: string
  abertura?: string
}) {
  const today = todayISO()
  const year = Number(today.slice(0, 4))
  const txs = useTransactionsSince(year - 1)
  const obligations = useLiveQuery(() => db.obligations.toArray(), [], [] as Obligation[])
  const upcoming = useUpcomingObligations(90)
  // Gráfico só no cliente (evita medir largura durante a pré-renderização).
  const mounted = React.useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  )

  const summary = React.useMemo(() => pjYearSummary(txs, entityId, year), [txs, entityId, year])
  const monthly = React.useMemo(() => revenueByMonth(txs, entityId, year), [txs, entityId, year])
  const grid = React.useMemo(
    () => dasMonthGrid({ today, obligations, transactions: txs, abertura }),
    [today, obligations, txs, abertura],
  )
  const param = getMeiAnnualLimit()
  const limit = meiLimitForYear(year, abertura, param.valueCents)
  const status = limitStatus(summary.revenue, limit.limitCents)
  const chartData = monthly.map((v, i) => ({ mes: MONTHS[i], valor: v }))
  const mine = upcoming.filter((o) => o.entityId === entityId || o.kind === "das" || o.kind === "dasn_simei").slice(0, 5)
  void companyId

  return (
    <>
      {regime === "mei" && (
        <Panel
          title={`Faturamento de ${year} x limite do MEI`}
          description={
            limit.proportional
              ? `Empresa aberta em ${formatDateBR(abertura)}: limite proporcional a ${limit.months} meses.`
              : "Limite anual de faturamento do MEI."
          }
          action={
            <a href={param.sources[0]?.url} target="_blank" rel="noopener noreferrer">
              <Pill tone={param.confirmation === "confirmada" ? "income" : "warning"}>
                {param.confirmation === "confirmada" ? "Limite confirmado" : "Confirmar limite"}
              </Pill>
            </a>
          }
        >
          <div className="space-y-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <span className="text-2xl font-semibold tabular">{formatMoney(summary.revenue)}</span>
              <span className="text-sm text-muted-foreground tabular">de {formatMoney(limit.limitCents)}</span>
            </div>
            <ProgressBar value={summary.revenue} max={limit.limitCents} tone="auto" />
            <p className="text-xs text-muted-foreground">
              {status.pct.toFixed(0)}% do limite ·{" "}
              {status.remainingCents >= 0
                ? `restam ${formatMoney(status.remainingCents)}`
                : `excedido em ${formatMoney(-status.remainingCents)}`}
            </p>
            {status.level !== "ok" && (
              <p className="rounded-lg bg-warning-soft p-3 text-sm text-warning">
                {status.level === "excedido"
                  ? "O faturamento passou do limite de referência. Procure um contador para entender as consequências."
                  : `Atenção: o faturamento passou de 80% do limite.`}{" "}
                O valor do limite é um parâmetro do app e pode mudar: confirme na fonte oficial.
              </p>
            )}
          </div>
        </Panel>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Faturamento no ano" value={formatMoney(summary.revenue)} icon={Banknote} tone="income" />
        <Stat label="Pró-labore" value={formatMoney(summary.proLabore)} icon={Wallet} tone="primary" hint="no ano" />
        <Stat label="Distribuição de lucros" value={formatMoney(summary.lucros)} icon={HandCoins} tone="primary" hint="no ano" />
        <Stat
          label="Despesas da empresa"
          value={formatMoney(summary.expenses)}
          icon={TrendingDown}
          tone="expense"
          hint={`+ ${formatMoney(summary.taxes)} em impostos`}
        />
      </div>

      <Panel title="Faturamento por mês" description={String(year)}>
        <div className="h-56 w-full">
          {mounted && (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 4, right: 4, left: 0, bottom: 0 }}>
                <CartesianGrid vertical={false} stroke="var(--border)" />
                <XAxis dataKey="mes" tickLine={false} axisLine={false} tick={{ fill: "var(--muted-foreground)", fontSize: 12 }} />
                <YAxis
                  width={52}
                  tickLine={false}
                  axisLine={false}
                  tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
                  tickFormatter={(v: number) => formatMoneyCompact(v)}
                />
                <Tooltip
                  cursor={{ fill: "var(--muted)" }}
                  formatter={(v) => [formatMoney(Number(v)), "Faturamento"]}
                  contentStyle={{
                    background: "var(--popover)",
                    color: "var(--popover-foreground)",
                    border: "1px solid var(--border)",
                    borderRadius: 12,
                    fontSize: 12,
                  }}
                />
                <Bar dataKey="valor" fill="var(--chart-1)" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </Panel>

      {regime === "mei" && (
        <Panel title="DAS nos últimos 12 meses" description="Pago = obrigação concluída ou despesa na categoria DAS (MEI) na competência.">
          <DasGrid months={grid} />
        </Panel>
      )}

      <Panel
        title="Próximos prazos"
        action={
          <Link href="/agenda/" className="text-xs font-medium text-primary underline-offset-4 hover:underline">
            Ver agenda
          </Link>
        }
      >
        {mine.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nenhum prazo nos próximos 90 dias.</p>
        ) : (
          <ul className="divide-y">
            {mine.map((o) => (
              <li key={o.id} className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{o.title}</p>
                  <p className="text-xs text-muted-foreground">
                    {OBLIGATION_KIND_LABEL[o.kind]} · {formatDateBR(o.dueDate)} · {formatRelativeDays(diffDays(today, o.dueDate))}
                  </p>
                </div>
                <ProvenanceBadge o={o} />
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </>
  )
}
