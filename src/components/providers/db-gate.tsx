"use client"

import * as React from "react"
import { db } from "@/db/database"
import { runStartupTasks } from "@/features/startup"
import { requestPersistence } from "@/db/storage"
import { Button } from "@/components/ui/button"

type State = { status: "loading" } | { status: "ready" } | { status: "error"; message: string } | { status: "outdated" }

/**
 * Abre o banco local antes de renderizar o app e executa tarefas de manutenção
 * (gerar lançamentos recorrentes e obrigações). Mostra erro claro se o
 * navegador bloquear o IndexedDB (ex.: navegação privada antiga).
 */
export function DbGate({ children }: { children: React.ReactNode }) {
  const [state, setState] = React.useState<State>({ status: "loading" })

  React.useEffect(() => {
    let cancelled = false
    db.open()
      .then(async () => {
        try {
          await runStartupTasks()
        } catch (err) {
          console.warn("Falha em tarefa de inicialização", err instanceof Error ? err.message : "")
        }
        // Pede ao navegador para não apagar os dados (silencioso quando já concedido).
        void requestPersistence()
        if (!cancelled) setState({ status: "ready" })
      })
      .catch((err: unknown) => {
        const name = (err as { name?: string })?.name
        const message =
          name === "VersionError"
            ? "Este aparelho tem dados de uma versão mais nova do Meu Bolso. Recarregue a página para atualizar o app."
            : "Não foi possível abrir o banco de dados local. Verifique se o navegador não está em modo privado e se há espaço disponível."
        if (!cancelled) setState({ status: "error", message })
      })
    const outdated = () => setState({ status: "outdated" })
    window.addEventListener("meubolso:db-outdated", outdated)
    return () => {
      cancelled = true
      window.removeEventListener("meubolso:db-outdated", outdated)
    }
  }, [])

  if (state.status === "ready") return <>{children}</>

  return (
    <div className="flex min-h-dvh items-center justify-center p-6">
      {state.status === "loading" ? (
        <div className="flex flex-col items-center gap-3 text-muted-foreground">
          <div className="size-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
          <span className="text-sm">Abrindo seus dados…</span>
        </div>
      ) : (
        <div className="max-w-sm space-y-4 text-center">
          <h1 className="text-lg font-semibold">
            {state.status === "outdated" ? "Nova versão disponível" : "Não foi possível abrir"}
          </h1>
          <p className="text-sm text-muted-foreground">
            {state.status === "outdated"
              ? "O Meu Bolso foi atualizado em outra aba. Recarregue para continuar."
              : state.message}
          </p>
          <Button onClick={() => window.location.reload()}>Recarregar</Button>
        </div>
      )}
    </div>
  )
}
