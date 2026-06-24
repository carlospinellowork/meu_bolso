"use client"

import * as React from "react"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { LayoutDashboard, ArrowUpDown, Target, BarChart3, LogOut, Wallet, Landmark } from "lucide-react"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { createClient } from "@/lib/supabase/client"

interface DashboardSidebarProps {
  userEmail: string
}

export function DashboardSidebar({ userEmail }: DashboardSidebarProps) {
  const pathname = usePathname()
  const router = useRouter()
  const supabase = createClient()

  async function handleLogout() {
    await supabase.auth.signOut()
    router.push("/login")
    router.refresh()
  }

  const navItems = [
    { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
    { label: "Transações", href: "/transacoes", icon: ArrowUpDown },
    { label: "Orçamentos", href: "/orcamentos", icon: Landmark },
    { label: "Metas", href: "/metas", icon: Target },
    { label: "Relatórios", href: "/relatorios", icon: BarChart3 },
  ]

  return (
    <>
      {/* --- DESKTOP SIDEBAR --- */}
      <aside className="hidden md:flex flex-col w-64 bg-neutral-900 border-r border-neutral-800 text-neutral-200 shrink-0 h-full">
        {/* Brand/Header */}
        <div className="flex items-center gap-3 px-6 py-6 border-b border-neutral-800/60">
          <div className="p-2 bg-purple-500/10 border border-purple-500/20 rounded-xl">
            <Wallet className="h-6 w-6 text-purple-400" />
          </div>
          <span className="text-xl font-bold bg-gradient-to-r from-purple-400 via-pink-400 to-purple-500 bg-clip-text text-transparent">
            Meu Bolso
          </span>
        </div>

        {/* Navigation Items */}
        <nav className="flex-1 px-4 py-6 space-y-1.5">
          {navItems.map((item) => {
            const Icon = item.icon
            const isActive = pathname === item.href
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-all duration-200",
                  isActive
                    ? "bg-purple-950/40 text-purple-400 border border-purple-500/20"
                    : "text-neutral-400 hover:text-white hover:bg-neutral-800/50 border border-transparent"
                )}
              >
                <Icon className="h-4.5 w-4.5" />
                {item.label}
              </Link>
            )
          })}
        </nav>

        {/* User / Footer */}
        <div className="p-4 border-t border-neutral-800 bg-neutral-950/20 space-y-3">
          <div className="flex flex-col px-2">
            <span className="text-xs text-neutral-500">Logado como</span>
            <span className="text-sm font-medium text-neutral-300 truncate" title={userEmail}>
              {userEmail}
            </span>
          </div>
          <Button
            variant="outline"
            className="w-full justify-start gap-3 border-neutral-800 bg-transparent hover:bg-red-950/20 hover:text-red-400 hover:border-red-500/20 text-neutral-400 transition-all duration-200"
            onClick={handleLogout}
          >
            <LogOut className="h-4.5 w-4.5" />
            Sair
          </Button>
        </div>
      </aside>

      {/* --- MOBILE BOTTOM NAVIGATION --- */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-50 bg-neutral-900/90 backdrop-blur-lg border-t border-neutral-800 flex items-center justify-around py-2 px-2 shadow-2xl">
        {navItems.map((item) => {
          const Icon = item.icon
          const isActive = pathname === item.href
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex flex-col items-center gap-1 py-1.5 px-3 rounded-xl transition-all duration-200 text-center",
                isActive
                  ? "text-purple-400"
                  : "text-neutral-500 hover:text-neutral-300"
              )}
            >
              <Icon className="h-5 w-5" />
              <span className="text-[10px] font-medium">{item.label}</span>
            </Link>
          )}
        )}
        <button
          onClick={handleLogout}
          className="flex flex-col items-center gap-1 py-1.5 px-3 text-neutral-500 hover:text-red-400 transition-all duration-200"
        >
          <LogOut className="h-5 w-5" />
          <span className="text-[10px] font-medium">Sair</span>
        </button>
      </nav>
    </>
  )
}
