import { db } from "@/db/database"
import { createRecord, updateRecord } from "@/db/repo"
import type { Contract } from "@/db/types"
import { syncObligations } from "@/features/obligations/sync"

export type ContractInput = Omit<Contract, "id" | "createdAt" | "updatedAt">

async function refresh() {
  try {
    await syncObligations() // atualiza/remover o prazo derivado do contrato
  } catch {
    // roda de novo ao abrir o app
  }
}

export async function saveContract(input: ContractInput, id?: string): Promise<void> {
  if (id) await updateRecord(db.contracts, id, input)
  else await createRecord<Contract>(db.contracts, input)
  await refresh()
}

export async function deleteContract(id: string): Promise<void> {
  await db.contracts.delete(id)
  await refresh()
}
