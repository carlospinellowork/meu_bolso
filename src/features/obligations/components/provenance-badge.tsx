"use client"

import { ExternalLink, FolderOpen, PencilLine, ShieldCheck } from "lucide-react"
import { Pill } from "@/components/common/page"
import type { Obligation } from "@/db/types"
import { PROVENANCE_LABEL, provenanceOf } from "../logic"

/**
 * Selo de procedência do prazo. "Confirmar prazo" leva à fonte oficial e
 * deixa claro que a data ainda precisa ser conferida pela pessoa.
 */
export function ProvenanceBadge({
  o,
}: {
  o: Pick<Obligation, "origin" | "confirmation" | "sourceUrl">
}) {
  const p = provenanceOf(o)
  const label = PROVENANCE_LABEL[p]
  if (p === "confirmar") {
    const pill = (
      <Pill tone="warning">
        <ExternalLink className="size-3" strokeWidth={2} />
        {label}
      </Pill>
    )
    return o.sourceUrl ? (
      <a
        href={o.sourceUrl}
        target="_blank"
        rel="noopener noreferrer"
        title="Prazo aproximado: confira na fonte oficial"
        className="inline-flex min-h-6 items-center"
      >
        {pill}
      </a>
    ) : (
      pill
    )
  }
  if (p === "confirmada") {
    return (
      <Pill tone="income">
        <ShieldCheck className="size-3" strokeWidth={2} />
        {label}
      </Pill>
    )
  }
  if (p === "cadastro") {
    return (
      <Pill tone="info">
        <FolderOpen className="size-3" strokeWidth={2} />
        {label}
      </Pill>
    )
  }
  return (
    <Pill>
      <PencilLine className="size-3" strokeWidth={2} />
      {label}
    </Pill>
  )
}
