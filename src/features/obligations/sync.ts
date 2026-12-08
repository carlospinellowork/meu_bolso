import { db } from "@/db/database"
import { buildRecord } from "@/db/repo"
import type { Obligation } from "@/db/types"
import { todayISO } from "@/lib/dates"
import { planObligations } from "@/rules/fiscal/engine"

/**
 * Gera/atualiza obrigações a partir das regras fiscais e de prazos de
 * contratos e documentos. Roda ao abrir o app e é idempotente.
 */
export async function syncObligations(): Promise<void> {
  await db.transaction("rw", [db.obligations, db.companies, db.contracts, db.documents], async () => {
    const [companies, existing, contracts, documents] = await Promise.all([
      db.companies.toArray(),
      db.obligations.toArray(),
      db.contracts.toArray(),
      db.documents.toArray(),
    ])
    const company = companies.find((c) => !c.archivedAt) ?? null
    const plan = planObligations({ today: todayISO(), company, existing, contracts, documents })

    if (plan.create.length) {
      await db.obligations.bulkAdd(plan.create.map((d) => buildRecord<Obligation>(d)))
    }
    for (const u of plan.update) {
      await db.obligations.update(u.id, u.patch as never)
    }
    if (plan.remove.length) await db.obligations.bulkDelete(plan.remove)
  })
}
