"use client"

import * as React from "react"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { Camera, CalendarPlus, FileUp, LayoutGrid, Plus, ReceiptText } from "lucide-react"
import { cn } from "@/lib/utils"
import { Sheet } from "@/components/common/sheet"
import { MOBILE_PRIMARY, NAV_GROUPS, SETTINGS_ITEM, isActive, type NavItem } from "./nav"
import { BackupReminder } from "./backup-reminder"

function Brand() {
  return (
    <Link href="/" className="flex items-center gap-2.5 px-2">
      <span className="flex size-9 items-center justify-center rounded-xl bg-hero text-highlight">
        <svg viewBox="0 0 512 512" className="size-5" aria-hidden>
          <path
            d="M136 150h240v150c0 52-54 92-120 112-66-20-120-60-120-112z"
            fill="none"
            stroke="currentColor"
            strokeWidth="36"
            strokeLinejoin="round"
          />
          <path d="M136 210h240" stroke="currentColor" strokeWidth="36" strokeLinecap="round" />
        </svg>
      </span>
      <span className="text-[15px] font-semibold tracking-tight">Meu Bolso</span>
    </Link>
  )
}

function SideLink({ item, pathname }: { item: NavItem; pathname: string }) {
  const active = isActive(pathname, item.href)
  const Icon = item.icon
  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex items-center gap-2.5 rounded-xl px-3 py-2 text-[13.5px] font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground",
        active && "bg-sidebar-accent text-sidebar-accent-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
      )}
    >
      <Icon className="size-[18px]" strokeWidth={1.75} />
      {item.label}
    </Link>
  )
}

function Sidebar({ pathname }: { pathname: string }) {
  return (
    <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-r border-sidebar-border bg-sidebar md:flex">
      <div className="px-3 pt-5 pb-4">
        <Brand />
      </div>
      <nav className="flex-1 space-y-5 overflow-y-auto px-3 pb-4">
        {NAV_GROUPS.map((g, i) => (
          <div key={i} className="space-y-0.5">
            {g.label && (
              <div className="px-2.5 pb-1 text-[11px] font-semibold tracking-wider text-muted-foreground/80 uppercase">
                {g.label}
              </div>
            )}
            {g.items.map((item) => (
              <SideLink key={item.href} item={item} pathname={pathname} />
            ))}
          </div>
        ))}
      </nav>
      <div className="border-t px-3 py-3">
        <SideLink item={SETTINGS_ITEM} pathname={pathname} />
      </div>
    </aside>
  )
}

const QUICK_ACTIONS = [
  { label: "Lançamento", description: "Receita, despesa ou transferência", href: "/movimentacoes/?novo=1", icon: ReceiptText },
  { label: "Fotografar documento", description: "Usa a câmera do celular", href: "/cofre/?novo=camera", icon: Camera },
  { label: "Importar arquivo", description: "PDF ou imagem do aparelho", href: "/cofre/?novo=1", icon: FileUp },
  { label: "Tarefa ou lembrete", description: "Adicionar à agenda", href: "/agenda/?novo=1", icon: CalendarPlus },
]

function BottomNav({ pathname }: { pathname: string }) {
  const router = useRouter()
  const [quickOpen, setQuickOpen] = React.useState(false)
  const [moreOpen, setMoreOpen] = React.useState(false)

  const go = (href: string) => {
    setQuickOpen(false)
    setMoreOpen(false)
    router.push(href)
  }

  const primaryActive = MOBILE_PRIMARY.some((i) => isActive(pathname, i.href))

  const tab = (item: NavItem) => {
    const active = isActive(pathname, item.href)
    const Icon = item.icon
    return (
      <Link
        key={item.href}
        href={item.href}
        aria-current={active ? "page" : undefined}
        className={cn(
          "relative flex flex-1 flex-col items-center gap-0.5 py-1.5 text-[10.5px] font-medium text-hero-foreground/55 transition-colors",
          active && "text-hero-foreground",
        )}
      >
        <Icon className="size-[22px]" strokeWidth={active ? 2 : 1.75} />
        {item.label}
        {active && <span className="absolute -bottom-0.5 size-1 rounded-full bg-highlight" />}
      </Link>
    )
  }

  return (
    <>
      <nav className="fixed inset-x-0 bottom-0 z-40 px-3 md:hidden pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <div className="mx-auto flex max-w-lg items-center rounded-[26px] bg-hero px-2 py-2 shadow-[0_12px_32px_-8px_rgb(16_20_45/0.45)]">
          {tab(MOBILE_PRIMARY[0])}
          {tab(MOBILE_PRIMARY[1])}
          <div className="flex flex-1 justify-center">
            <button
              type="button"
              aria-label="Adicionar"
              onClick={() => setQuickOpen(true)}
              className="flex size-12 items-center justify-center rounded-full bg-highlight text-highlight-foreground active:scale-95 transition-transform"
            >
              <Plus className="size-6" strokeWidth={2.25} />
            </button>
          </div>
          {tab(MOBILE_PRIMARY[2])}
          <button
            type="button"
            onClick={() => setMoreOpen(true)}
            className={cn(
              "relative flex flex-1 flex-col items-center gap-0.5 py-1.5 text-[10.5px] font-medium text-hero-foreground/55",
              !primaryActive && "text-hero-foreground",
            )}
          >
            <LayoutGrid className="size-[22px]" strokeWidth={!primaryActive ? 2 : 1.75} />
            Mais
            {!primaryActive && <span className="absolute -bottom-0.5 size-1 rounded-full bg-highlight" />}
          </button>
        </div>
      </nav>

      <Sheet open={quickOpen} onOpenChange={setQuickOpen} title="Adicionar" size="sm">
        <div className="grid gap-2 pb-2">
          {QUICK_ACTIONS.map((a) => (
            <button
              key={a.href}
              onClick={() => go(a.href)}
              className="flex items-center gap-3 rounded-2xl border bg-card p-3 text-left active:bg-muted"
            >
              <span className="flex size-11 items-center justify-center rounded-full bg-accent text-accent-foreground">
                <a.icon className="size-5" strokeWidth={1.75} />
              </span>
              <span>
                <span className="block text-sm font-medium">{a.label}</span>
                <span className="block text-xs text-muted-foreground">{a.description}</span>
              </span>
            </button>
          ))}
        </div>
      </Sheet>

      <Sheet open={moreOpen} onOpenChange={setMoreOpen} title="Todas as áreas" size="sm">
        <div className="space-y-4 pb-2">
          {[...NAV_GROUPS, { label: "Sistema", items: [SETTINGS_ITEM] }].map((g, i) => (
            <div key={i}>
              {g.label && (
                <div className="pb-2 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">{g.label}</div>
              )}
              <div className="grid grid-cols-3 gap-2">
                {g.items.map((item) => {
                  const active = isActive(pathname, item.href)
                  return (
                    <button
                      key={item.href}
                      onClick={() => go(item.href)}
                      className={cn(
                        "flex flex-col items-center gap-1.5 rounded-xl border bg-card px-1 py-3 text-center text-xs font-medium active:bg-muted",
                        active && "border-primary/40 bg-accent text-accent-foreground",
                      )}
                    >
                      <item.icon className="size-5" strokeWidth={1.75} />
                      <span className="leading-tight">{item.label}</span>
                    </button>
                  )
                })}
              </div>
            </div>
          ))}
        </div>
      </Sheet>
    </>
  )
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() ?? "/"
  return (
    <div className="flex min-h-dvh w-full">
      <Sidebar pathname={pathname} />
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between border-b bg-background/90 px-4 py-2.5 backdrop-blur-md md:hidden pt-safe">
          <Brand />
          <Link
            href={SETTINGS_ITEM.href}
            aria-label="Ajustes"
            className="rounded-lg p-2 text-muted-foreground hover:bg-muted"
          >
            <SETTINGS_ITEM.icon className="size-5" strokeWidth={1.75} />
          </Link>
        </header>
        <main className="flex-1 pb-32 md:pb-10">
          <div className="mx-auto w-full max-w-6xl space-y-6 px-4 pt-5 md:px-8 md:pt-8">
            <BackupReminder />
            {children}
          </div>
        </main>
      </div>
      <BottomNav pathname={pathname} />
    </div>
  )
}
