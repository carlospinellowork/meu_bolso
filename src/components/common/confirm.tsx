"use client"

import * as React from "react"
import { Sheet } from "./sheet"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

interface ConfirmOptions {
  title: string
  description?: string
  confirmLabel?: string
  cancelLabel?: string
  destructive?: boolean
  /** Exige digitar esta palavra para confirmar (operações irreversíveis). */
  typeToConfirm?: string
}

type Resolver = (ok: boolean) => void

const Ctx = React.createContext<(o: ConfirmOptions) => Promise<boolean>>(async () => false)

export function ConfirmProvider({ children }: { children: React.ReactNode }) {
  const [opts, setOpts] = React.useState<ConfirmOptions | null>(null)
  const [typed, setTyped] = React.useState("")
  const resolver = React.useRef<Resolver | null>(null)

  const confirm = React.useCallback((o: ConfirmOptions) => {
    setTyped("")
    setOpts(o)
    return new Promise<boolean>((resolve) => {
      resolver.current = resolve
    })
  }, [])

  const close = (ok: boolean) => {
    resolver.current?.(ok)
    resolver.current = null
    setOpts(null)
  }

  const blocked = !!opts?.typeToConfirm && typed.trim().toUpperCase() !== opts.typeToConfirm.toUpperCase()

  return (
    <Ctx.Provider value={confirm}>
      {children}
      <Sheet
        open={!!opts}
        onOpenChange={(o) => !o && close(false)}
        title={opts?.title ?? ""}
        description={opts?.description}
        size="sm"
        footer={
          <>
            <Button variant="outline" size="lg" onClick={() => close(false)}>
              {opts?.cancelLabel ?? "Cancelar"}
            </Button>
            <Button
              size="lg"
              variant={opts?.destructive ? "destructive" : "default"}
              disabled={blocked}
              onClick={() => close(true)}
            >
              {opts?.confirmLabel ?? "Confirmar"}
            </Button>
          </>
        }
      >
        {opts?.typeToConfirm ? (
          <div className="space-y-2 pt-1">
            <p className="text-sm text-muted-foreground">
              Digite <strong className="font-mono text-foreground">{opts.typeToConfirm}</strong> para confirmar.
            </p>
            <Input value={typed} onChange={(e) => setTyped(e.target.value)} autoFocus autoCapitalize="characters" />
          </div>
        ) : null}
      </Sheet>
    </Ctx.Provider>
  )
}

/** const confirm = useConfirm(); if (await confirm({ title: "Excluir?" })) ... */
export function useConfirm() {
  return React.useContext(Ctx)
}
