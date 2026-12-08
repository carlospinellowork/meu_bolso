"use client"

import { Suspense } from "react"
import { Vault } from "@/features/documents/components/vault"

export default function CofrePage() {
  return (
    <Suspense fallback={null}>
      <Vault />
    </Suspense>
  )
}
