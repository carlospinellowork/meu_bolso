import type { Table } from "dexie"
import { newId } from "@/lib/ids"
import { db } from "./database"
import type { Base } from "./types"
import { describeStorageError } from "./storage"

type NewRecord<T extends Base> = Omit<T, "id" | "createdAt" | "updatedAt"> & { id?: string }

/** Cria um registro preenchendo id e carimbos de data. */
export async function createRecord<T extends Base>(table: Table<T, string>, data: NewRecord<T>): Promise<T> {
  const now = new Date().toISOString()
  const record = { ...data, id: data.id ?? newId(), createdAt: now, updatedAt: now } as T
  try {
    await table.add(record)
  } catch (err) {
    throw describeStorageError(err)
  }
  return record
}

export async function updateRecord<T extends Base>(
  table: Table<T, string>,
  id: string,
  patch: Partial<Omit<T, "id" | "createdAt">>,
): Promise<void> {
  try {
    // Dexie tipa UpdateSpec de forma recursiva; aqui o patch é raso.
    await table.update(id, { ...patch, updatedAt: new Date().toISOString() } as never)
  } catch (err) {
    throw describeStorageError(err)
  }
}

export async function deleteRecord<T extends Base>(table: Table<T, string>, id: string): Promise<void> {
  await table.delete(id)
}

/** Monta um objeto de registro novo sem gravar (para bulkAdd dentro de transações). */
export function buildRecord<T extends Base>(data: NewRecord<T>): T {
  const now = new Date().toISOString()
  return { ...data, id: data.id ?? newId(), createdAt: now, updatedAt: now } as T
}

export async function getSetting<T>(key: string): Promise<T | undefined> {
  const s = await db.settings.get(key)
  return s?.value as T | undefined
}

export async function setSetting(key: string, value: unknown): Promise<void> {
  await db.settings.put({ key, value })
}

export function isActive<T extends Base>(r: T): boolean {
  return !r.archivedAt
}
