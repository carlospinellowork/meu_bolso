"use client"

import { useLiveQuery } from "dexie-react-hooks"
import * as React from "react"
import { db } from "@/db/database"
import type { DocumentRecord } from "@/db/types"

/** Todos os documentos ativos (atualiza sozinho quando o banco muda). */
export function useDocuments(): DocumentRecord[] | undefined {
  return useLiveQuery(async () => (await db.documents.toArray()).filter((d) => !d.archivedAt), [])
}

/** Cria uma object URL para o blob e a revoga ao trocar/desmontar. */
export function useObjectUrl(blob: Blob | null | undefined): string | null {
  const [url, setUrl] = React.useState<string | null>(null)
  React.useEffect(() => {
    if (!blob) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setUrl(null)
      return
    }
    const u = URL.createObjectURL(blob)
    setUrl(u)
    return () => URL.revokeObjectURL(u)
  }, [blob])
  return url
}

/** Miniatura (Blob) do arquivo de capa de um documento. */
export function useThumbBlob(coverFileId: string | null | undefined): Blob | null {
  return useLiveQuery(async () => (coverFileId ? ((await db.files.get(coverFileId))?.thumb ?? null) : null), [coverFileId], null) ?? null
}
