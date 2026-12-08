"use client"

import * as React from "react"

export type ThemePref = "system" | "light" | "dark"
const KEY = "meubolso-theme"

interface ThemeCtx {
  pref: ThemePref
  resolved: "light" | "dark"
  setPref: (p: ThemePref) => void
}

const Ctx = React.createContext<ThemeCtx>({ pref: "system", resolved: "light", setPref: () => {} })

function systemDark() {
  return typeof window !== "undefined" && window.matchMedia("(prefers-color-scheme: dark)").matches
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [pref, setPrefState] = React.useState<ThemePref>("system")
  const [resolved, setResolved] = React.useState<"light" | "dark">("light")

  React.useEffect(() => {
    const stored = (localStorage.getItem(KEY) as ThemePref | null) ?? "system"
    // eslint-disable-next-line react-hooks/set-state-in-effect -- sincroniza com a preferência salva (indisponível no pré-render)
    setPrefState(stored)
  }, [])

  React.useEffect(() => {
    const apply = () => {
      const dark = pref === "dark" || (pref === "system" && systemDark())
      document.documentElement.classList.toggle("dark", dark)
      setResolved(dark ? "dark" : "light")
    }
    apply()
    const mq = window.matchMedia("(prefers-color-scheme: dark)")
    mq.addEventListener("change", apply)
    return () => mq.removeEventListener("change", apply)
  }, [pref])

  const setPref = React.useCallback((p: ThemePref) => {
    localStorage.setItem(KEY, p)
    setPrefState(p)
  }, [])

  return <Ctx.Provider value={{ pref, resolved, setPref }}>{children}</Ctx.Provider>
}

export function useTheme() {
  return React.useContext(Ctx)
}
