"use client"

import * as React from "react"
import Link from "next/link"
import { CalendarClock, Plus, ScrollText } from "lucide-react"
import { toast } from "sonner"
import { EmptyState, PageHeader, Pill, Segmented } from "@/components/common/page"
import { Button, buttonVariants } from "@/components/ui/button"
import type { Obligation } from "@/db/types"
import { todayISO } from "@/lib/dates"
import { useQueryFlag } from "@/features/shared/hooks"
import { useObligations } from "../hooks"
import { groupObligations } from "../logic"
import { undoObligation } from "../repo"
import { CompleteSheet } from "./complete-sheet"
import { MonthView } from "./month-view"
import { ObligationForm } from "./obligation-form"
import { ObligationRow } from "./obligation-row"

export function AgendaView() {
  const all = useObligations()
  const today = todayISO()
  const [flag, clearFlag] = useQueryFlag("novo")
  const [mode, setMode] = React.useState<"lista" | "mes">("lista")
  const [creating, setCreating] = React.useState(false)
  const [editing, setEditing] = React.useState<Obligation | null>(null)
  const [completing, setCompleting] = React.useState<Obligation | null>(null)

  // ?novo=1 abre o formulário uma vez; o parâmetro é removido ao fechar.
  const [flagUsed, setFlagUsed] = React.useState(false)
  const showNew = creating || (flag === "1" && !flagUsed)

  const groups = React.useMemo(() => groupObligations(all, today), [all, today])
  const visible = groups.filter((g) => g.items.length > 0)

  const handlers = {
    today,
    onOpen: setEditing,
    onComplete: setCompleting,
    onUndo: async (o: Obligation) => {
      await undoObligation(o.id)
      toast.success("Conclusão desfeita.")
    },
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Agenda"
        description="Prazos fiscais, contratos, documentos e tarefas."
        actions={
          <>
            <Link href="/agenda/regras/" className={buttonVariants({ variant: "outline" })}>
              <ScrollText /> Regras fiscais
            </Link>
            <Button onClick={() => setCreating(true)}>
              <Plus /> Nova tarefa
            </Button>
          </>
        }
      />
      <Segmented
        value={mode}
        onChange={setMode}
        options={[
          { value: "lista", label: "Lista" },
          { value: "mes", label: "Mês" },
        ]}
      />

      {mode === "mes" ? (
        <MonthView obligations={all} {...handlers} />
      ) : visible.length === 0 ? (
        <EmptyState
          icon={CalendarClock}
          title="Nenhum prazo por aqui"
          description="Cadastre a empresa, contratos e documentos com validade para a agenda se preencher sozinha, ou crie uma tarefa."
          action={<Button onClick={() => setCreating(true)}>Nova tarefa</Button>}
        />
      ) : (
        visible.map((g) => (
          <section key={g.id} className="space-y-2">
            <h2 className="flex items-center gap-2 text-sm font-semibold">
              {g.label}
              <Pill tone={g.id === "atrasadas" ? "expense" : "neutral"}>{g.items.length}</Pill>
            </h2>
            <ul className="space-y-2">
              {g.items.map((o) => (
                <ObligationRow key={o.id} o={o} {...handlers} />
              ))}
            </ul>
          </section>
        ))
      )}

      <p className="text-xs text-muted-foreground">
        Prazos marcados como &ldquo;Confirmar prazo&rdquo; são aproximados: confira na fonte oficial. A agenda é um
        lembrete e não substitui a orientação de um contador.
      </p>

      <ObligationForm
        target={editing}
        creating={showNew}
        onClose={() => {
          setEditing(null)
          setCreating(false)
          setFlagUsed(true)
          clearFlag()
        }}
      />
      <CompleteSheet o={completing} onClose={() => setCompleting(null)} />
    </div>
  )
}
