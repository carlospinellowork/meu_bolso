import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight } from "lucide-react"
import type { Category, TxType } from "@/db/types"
import { cn } from "@/lib/utils"

/** Marcador circular com a cor da categoria e a direção do lançamento. */
export function CategoryDot({ category, type, className }: { category?: Category; type: TxType; className?: string }) {
  const Icon = type === "income" ? ArrowDownLeft : type === "transfer" ? ArrowLeftRight : ArrowUpRight
  const color = type === "transfer" ? "var(--info)" : (category?.color ?? "var(--muted-foreground)")
  return (
    <span
      className={cn("flex size-10 shrink-0 items-center justify-center rounded-xl", className)}
      style={{ backgroundColor: `color-mix(in oklab, ${color} 14%, transparent)`, color }}
    >
      <Icon className="size-[18px]" strokeWidth={2} />
    </span>
  )
}
