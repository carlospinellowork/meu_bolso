import { db } from "@/db/database"
import { createRecord, updateRecord } from "@/db/repo"
import type { Asset } from "@/db/types"

export type AssetDraft = Omit<Asset, "id" | "createdAt" | "updatedAt" | "archivedAt">

export async function saveAsset(id: string | null, draft: AssetDraft): Promise<void> {
  if (id) await updateRecord(db.assets, id, draft)
  else await createRecord<Asset>(db.assets, draft)
}

export async function deleteAsset(id: string): Promise<void> {
  await db.transaction("rw", db.assets, db.links, async () => {
    await db.links.where("[targetType+targetId]").equals(["asset", id]).delete()
    await db.assets.delete(id)
  })
}
