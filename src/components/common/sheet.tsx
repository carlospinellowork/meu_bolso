"use client"

import * as React from "react"
import { Dialog as DialogPrimitive } from "@base-ui/react/dialog"
import { XIcon } from "lucide-react"
import { cn } from "@/lib/utils"

interface SheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description?: string
  children: React.ReactNode
  /** Ações fixas no rodapé (ex.: botões Salvar/Cancelar). */
  footer?: React.ReactNode
  className?: string
  size?: "sm" | "md" | "lg"
}

/**
 * Painel responsivo: no celular abre de baixo para cima ocupando a largura
 * (alcançável com uma mão); no desktop vira um diálogo centralizado.
 */
export function Sheet({ open, onOpenChange, title, description, children, footer, className, size = "md" }: SheetProps) {
  return (
    <DialogPrimitive.Root open={open} onOpenChange={(o) => onOpenChange(o)}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Backdrop className="fixed inset-0 z-50 bg-black/30 data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0" />
        <DialogPrimitive.Popup
          className={cn(
            "fixed z-50 flex flex-col bg-popover text-popover-foreground shadow-xl outline-none",
            // mobile: bottom sheet
            "inset-x-0 bottom-0 max-h-[92dvh] rounded-t-2xl data-open:animate-in data-open:slide-in-from-bottom data-closed:animate-out data-closed:slide-out-to-bottom",
            // desktop: diálogo
            "md:inset-x-auto md:bottom-auto md:top-1/2 md:left-1/2 md:max-h-[85dvh] md:w-full md:-translate-x-1/2 md:-translate-y-1/2 md:rounded-2xl md:border md:data-open:slide-in-from-bottom-0 md:data-open:zoom-in-95 md:data-closed:zoom-out-95",
            size === "sm" && "md:max-w-md",
            size === "md" && "md:max-w-lg",
            size === "lg" && "md:max-w-2xl",
            className,
          )}
        >
          <div className="mx-auto mt-2 h-1 w-10 shrink-0 rounded-full bg-border md:hidden" />
          <div className="flex items-start justify-between gap-4 px-5 pt-4 pb-2">
            <div className="space-y-1">
              <DialogPrimitive.Title className="text-base font-semibold leading-tight">{title}</DialogPrimitive.Title>
              {description && (
                <DialogPrimitive.Description className="text-sm text-muted-foreground">
                  {description}
                </DialogPrimitive.Description>
              )}
            </div>
            <DialogPrimitive.Close
              aria-label="Fechar"
              className="-mr-2 -mt-1 rounded-lg p-2 text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <XIcon className="size-4" />
            </DialogPrimitive.Close>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-4">{children}</div>
          {footer && (
            <div className="flex shrink-0 flex-col-reverse gap-2 border-t bg-muted/40 px-5 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:flex-row sm:justify-end md:rounded-b-2xl">
              {footer}
            </div>
          )}
        </DialogPrimitive.Popup>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}
