"use client"

import { FileText, Image as ImageIcon } from "lucide-react"
import { cn } from "@/lib/utils"
import { useObjectUrl, useThumbBlob } from "../hooks"

/** Miniatura do documento; sem miniatura (PDF) mostra um ícone. */
export function DocThumb({
  coverFileId,
  className,
  pdf,
}: {
  coverFileId: string | null | undefined
  className?: string
  pdf?: boolean
}) {
  const blob = useThumbBlob(coverFileId)
  const url = useObjectUrl(blob)
  return (
    <div className={cn("flex shrink-0 items-center justify-center overflow-hidden rounded-lg bg-muted text-muted-foreground", className)}>
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt="" className="size-full object-cover" />
      ) : pdf === false ? (
        <ImageIcon className="size-5" strokeWidth={1.75} />
      ) : (
        <FileText className="size-5" strokeWidth={1.75} />
      )}
    </div>
  )
}
