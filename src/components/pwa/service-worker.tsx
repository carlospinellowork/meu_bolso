"use client"

import * as React from "react"
import { toast } from "sonner"
import { BASE_PATH } from "@/lib/utils"

/**
 * Registra o service worker (só em produção) e avisa quando há versão nova.
 * A atualização só é aplicada quando o usuário aceita — nunca no meio de um formulário.
 */
export function ServiceWorkerManager() {
  React.useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return

    let refreshing = false
    const onControllerChange = () => {
      if (refreshing) return
      refreshing = true
      window.location.reload()
    }
    navigator.serviceWorker.addEventListener("controllerchange", onControllerChange)

    const promptUpdate = (worker: ServiceWorker) => {
      toast("Nova versão do Meu Bolso disponível", {
        duration: Infinity,
        action: { label: "Atualizar", onClick: () => worker.postMessage("SKIP_WAITING") },
      })
    }

    navigator.serviceWorker
      .register(`${BASE_PATH}/sw.js`, { scope: `${BASE_PATH}/` })
      .then((reg) => {
        if (reg.waiting && navigator.serviceWorker.controller) promptUpdate(reg.waiting)
        reg.addEventListener("updatefound", () => {
          const nw = reg.installing
          if (!nw) return
          nw.addEventListener("statechange", () => {
            if (nw.state === "installed" && navigator.serviceWorker.controller) promptUpdate(nw)
          })
        })
        // Verifica atualizações ao voltar para o app.
        const check = () => document.visibilityState === "visible" && reg.update().catch(() => {})
        document.addEventListener("visibilitychange", check)
      })
      .catch(() => {
        /* offline ou bloqueado: o app continua funcionando sem SW */
      })

    return () => navigator.serviceWorker.removeEventListener("controllerchange", onControllerChange)
  }, [])

  return null
}
