"use client"

import { Suspense } from "react"
import { DocumentViewer } from "@/features/documents/components/viewer"

export default function VerDocumentoPage() {
  return (
    <Suspense fallback={null}>
      <DocumentViewer />
    </Suspense>
  )
}
