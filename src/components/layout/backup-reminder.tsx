"use client"

import * as React from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { useLiveQuery } from "dexie-react-hooks"
import { ShieldAlert, X } from "lucide-react"
import { db } from "@/db/database"
import { diffDays, todayISO } from "@/lib/dates"

const REMIND_AFTER_DAYS = 7

/** Aviso no Início quando há dados e o último backup está antigo (ou nunca foi feito). */
export function BackupReminder() {
  const pathname = usePathname()
  const [hidden, setHidden] = React.useState(false)

  const info = useLiveQuery(async () => {
    const [tx, docs, last] = await Promise.all([
      db.transactions.count(),
      db.documents.count(),
      db.settings.get("lastBackupAt"),
    ])
    return { hasData: tx + docs > 0, last: (last?.value as string | undefined) ?? null }
  }, [])

  if (hidden || pathname !== "/" || !info?.hasData) return null
  const days = info.last ? diffDays(info.last.slice(0, 10), todayISO()) : null
  if (days !== null && days < REMIND_AFTER_DAYS) return null

  return (
    <div className="flex items-start gap-3 rounded-2xl border border-warning/30 bg-warning-soft px-4 py-3 text-sm">
      <ShieldAlert className="mt-0.5 size-5 shrink-0 text-warning" strokeWidth={1.75} />
      <div className="flex-1">
        <p className="font-medium">
          {days === null ? "Você ainda não fez nenhum backup." : `Seu último backup foi há ${days} dias.`}
        </p>
        <p className="text-muted-foreground">
          Seus dados ficam só neste aparelho. Um backup protege contra perda e permite levar tudo para outro dispositivo.{" "}
          <Link href="/ajustes/backup/" className="font-medium text-primary underline underline-offset-2">
            Fazer backup agora
          </Link>
        </p>
      </div>
      <button aria-label="Dispensar" onClick={() => setHidden(true)} className="rounded p-1 text-muted-foreground hover:bg-black/5">
        <X className="size-4" />
      </button>
    </div>
  )
}
