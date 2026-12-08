import { generateAllRecurrences } from "./transactions/repo"
import { syncObligations } from "./obligations/sync"

/** Tarefas de manutenção ao abrir o app. Cada uma é tolerante a falhas. */
export async function runStartupTasks(): Promise<void> {
  const tasks: [string, () => Promise<void>][] = [
    ["recorrências", generateAllRecurrences],
    ["obrigações", syncObligations],
  ]
  for (const [name, fn] of tasks) {
    try {
      await fn()
    } catch (err) {
      console.warn(`Falha ao atualizar ${name}:`, err instanceof Error ? err.message : "erro")
    }
  }
}
