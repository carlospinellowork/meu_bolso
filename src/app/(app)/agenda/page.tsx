"use client"

import { Suspense } from "react"
import { AgendaView } from "@/features/obligations/components/agenda-view"

export default function AgendaPage() {
  return (
    <Suspense fallback={null}>
      <AgendaView />
    </Suspense>
  )
}
