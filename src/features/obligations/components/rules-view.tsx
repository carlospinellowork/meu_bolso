"use client"

import Link from "next/link"
import { ArrowLeft, ExternalLink } from "lucide-react"
import { PageHeader, Panel, Pill } from "@/components/common/page"
import { buttonVariants } from "@/components/ui/button"
import { formatDateBR } from "@/lib/dates"
import { formatMoney } from "@/lib/money"
import { FISCAL_RULES, type RuleConfirmation, type RuleSource } from "@/rules/fiscal"

function StatusPill({ c }: { c: RuleConfirmation }) {
  return c === "confirmada" ? <Pill tone="income">Confirmada</Pill> : <Pill tone="warning">Pendente de confirmação</Pill>
}

function Sources({ sources }: { sources: RuleSource[] }) {
  return (
    <ul className="space-y-1">
      {sources.map((s) => (
        <li key={s.url}>
          <a
            href={s.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-sm text-primary underline-offset-4 hover:underline"
          >
            {s.label} <ExternalLink className="size-3" />
          </a>
        </li>
      ))}
    </ul>
  )
}

export function RulesView() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Regras fiscais"
        description={`Conjunto de regras versão ${FISCAL_RULES.version}, atualizado em ${formatDateBR(FISCAL_RULES.updatedAt)}.`}
        actions={
          <Link href="/agenda/" className={buttonVariants({ variant: "outline" })}>
            <ArrowLeft /> Agenda
          </Link>
        }
      />
      <p className="rounded-xl bg-muted/60 p-3 text-sm text-muted-foreground">
        Estas regras ficam embutidas no app e podem ser atualizadas numa nova versão dele. {FISCAL_RULES.notice} Regras
        marcadas como pendentes de confirmação usam datas aproximadas ou valores que podem mudar: confira sempre na fonte.
      </p>

      <div className="grid gap-4 md:grid-cols-2">
        {FISCAL_RULES.rules.map((r) => (
          <Panel
            key={r.id}
            title={r.title}
            description={`Regra ${r.id} · versão ${r.version}`}
            action={<StatusPill c={r.confirmation} />}
          >
            <div className="space-y-3 text-sm">
              <p>{r.description}</p>
              <p className="text-xs text-muted-foreground">Verificada em {formatDateBR(r.verifiedAt)}</p>
              <Sources sources={r.sources} />
            </div>
          </Panel>
        ))}
      </div>

      <h2 className="text-sm font-semibold">Parâmetros</h2>
      <div className="grid gap-4 md:grid-cols-2">
        {FISCAL_RULES.parameters.map((p) => (
          <Panel
            key={p.id}
            title={p.title}
            description={`Parâmetro ${p.id} · versão ${p.version}`}
            action={<StatusPill c={p.confirmation} />}
          >
            <div className="space-y-3 text-sm">
              <p className="text-lg font-semibold tabular">{formatMoney(p.valueCents)}</p>
              <p>{p.description}</p>
              <p className="text-xs text-muted-foreground">Verificado em {formatDateBR(p.verifiedAt)}</p>
              <Sources sources={p.sources} />
            </div>
          </Panel>
        ))}
      </div>
    </div>
  )
}
