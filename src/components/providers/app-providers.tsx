"use client"

import * as React from "react"
import { Toaster } from "sonner"
import { ThemeProvider, useTheme } from "./theme-provider"
import { ConfirmProvider } from "@/components/common/confirm"
import { ServiceWorkerManager } from "@/components/pwa/service-worker"
import { DbGate } from "./db-gate"

function ThemedToaster() {
  const { resolved } = useTheme()
  return (
    <Toaster
      theme={resolved}
      position="top-center"
      richColors
      closeButton
      toastOptions={{ className: "font-sans" }}
    />
  )
}

export function AppProviders({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider>
      <ConfirmProvider>
        <DbGate>{children}</DbGate>
        <ServiceWorkerManager />
        <ThemedToaster />
      </ConfirmProvider>
    </ThemeProvider>
  )
}
