"use client"

import { useLiveQuery } from "dexie-react-hooks"
import * as React from "react"
import { useSearchParams } from "next/navigation"
import { db } from "@/db/database"
import type { Account, Card, Category, Company, Entity } from "@/db/types"

const byName = <T extends { name: string }>(a: T, b: T) => a.name.localeCompare(b.name, "pt-BR")

export function useEntities(): Entity[] {
  return useLiveQuery(() => db.entities.toArray(), [], [] as Entity[]).filter((e) => !e.archivedAt)
}

export function useCompanies(): Company[] {
  return useLiveQuery(() => db.companies.toArray(), [], [] as Company[]).filter((c) => !c.archivedAt)
}

/** A empresa principal (o MEI), se cadastrada. */
export function useMainCompany(): Company | undefined {
  return useCompanies()[0]
}

export function useCategories(kind?: Category["kind"]): Category[] {
  const all = useLiveQuery(() => db.categories.toArray(), [], [] as Category[])
  return React.useMemo(
    () => all.filter((c) => !c.archivedAt && (!kind || c.kind === kind)).sort(byName),
    [all, kind],
  )
}

export function useCategoryMap(): Map<string, Category> {
  const all = useLiveQuery(() => db.categories.toArray(), [], [] as Category[])
  return React.useMemo(() => new Map(all.map((c) => [c.id, c])), [all])
}

export function useAccounts(includeArchived = false): Account[] {
  const all = useLiveQuery(() => db.accounts.toArray(), [], [] as Account[])
  return React.useMemo(() => all.filter((a) => includeArchived || !a.archivedAt).sort(byName), [all, includeArchived])
}

export function useCards(includeArchived = false): Card[] {
  const all = useLiveQuery(() => db.cards.toArray(), [], [] as Card[])
  return React.useMemo(() => all.filter((c) => includeArchived || !c.archivedAt).sort(byName), [all, includeArchived])
}

export function useEntityName(): (id: string | null | undefined) => string {
  const entities = useLiveQuery(() => db.entities.toArray(), [], [] as Entity[])
  const companies = useLiveQuery(() => db.companies.toArray(), [], [] as Company[])
  return React.useCallback(
    (id) => {
      if (!id) return ""
      const c = companies.find((x) => x.entityId === id)
      if (c) return c.nomeFantasia || c.razaoSocial
      return entities.find((e) => e.id === id)?.name ?? ""
    },
    [entities, companies],
  )
}

/**
 * Lê um parâmetro de URL (?novo=1) e o remove depois de consumido.
 * Precisa estar dentro de <Suspense> (exigência do export estático).
 */
export function useQueryFlag(name: string): [string | null, () => void] {
  const params = useSearchParams()
  const value = params.get(name)
  const clear = React.useCallback(() => {
    const url = new URL(window.location.href)
    url.searchParams.delete(name)
    window.history.replaceState(null, "", url.toString())
  }, [name])
  return [value, clear]
}
