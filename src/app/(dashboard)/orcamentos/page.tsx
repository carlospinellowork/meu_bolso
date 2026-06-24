"use client"

import * as React from "react"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import {
  Landmark,
  Plus,
  Loader2,
  Calendar,
  AlertTriangle,
  TrendingDown,
  Percent,
  Check,
  ChevronLeft,
  ChevronRight
} from "lucide-react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Progress } from "@/components/ui/progress"
import { CATEGORIES } from "@/types"
import { budgetService } from "@/services/budgets"
import { transactionService } from "@/services/transactions"
import { cn, formatCurrency } from "@/lib/utils"

export default function OrcamentosPage() {
  const [mounted, setMounted] = React.useState(false)
  const queryClient = useQueryClient()

  // Controle de Mês
  const [currentDate, setCurrentDate] = React.useState(() => new Date())
  const currentMonthStr = React.useMemo(() => {
    return `${currentDate.getFullYear()}-${String(currentDate.getMonth() + 1).padStart(2, "0")}`
  }, [currentDate])

  const currentMonthName = React.useMemo(() => {
    return currentDate.toLocaleString("pt-BR", { month: "long", year: "numeric" })
  }, [currentDate])

  // Estados para edição/criação de orçamentos
  const [editingCategory, setEditingCategory] = React.useState<string | null>(null)
  const [inputValue, setInputValue] = React.useState("")

  React.useEffect(() => {
    setMounted(true)
  }, [])

  // Buscar orçamentos do mês atual
  const { data: budgets = [], isLoading: loadingBudgets } = useQuery({
    queryKey: ["budgets", currentMonthStr],
    queryFn: () => budgetService.getBudgets(currentMonthStr),
    enabled: mounted,
  })

  // Buscar transações para bater com os limites
  const { data: transactions = [], isLoading: loadingTx } = useQuery({
    queryKey: ["transactions", currentMonthStr],
    queryFn: () => transactionService.getTransactions(currentMonthStr),
    enabled: mounted,
  })

  // Mutation para Upsert de orçamento
  const upsertBudgetMutation = useMutation({
    mutationFn: ({ category, amount }: { category: string; amount: number }) =>
      budgetService.upsertBudget(category, amount, currentMonthStr),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["budgets", currentMonthStr] })
      setEditingCategory(null)
      setInputValue("")
    },
  })

  // Calcular o total gasto por categoria (apenas transações do tipo expense)
  const expensesByCategory = React.useMemo(() => {
    const map: Record<string, number> = {}
    transactions
      .filter((t) => t.type === "expense")
      .forEach((t) => {
        map[t.category] = (map[t.category] || 0) + Number(t.amount)
      })
    return map
  }, [transactions])

  // Total das despesas do mês
  const totalGasto = React.useMemo(() => {
    return Object.values(expensesByCategory).reduce((acc, val) => acc + val, 0)
  }, [expensesByCategory])

  // Limite total planejado
  const totalOrcado = React.useMemo(() => {
    return budgets.reduce((acc, b) => acc + Number(b.limit_amount), 0)
  }, [budgets])

  function handleSaveBudget(category: string) {
    const val = parseFloat(inputValue.replace(",", "."))
    if (isNaN(val) || val < 0) return
    upsertBudgetMutation.mutate({ category, amount: val })
  }

  function handleEditClick(category: string, currentLimit?: number) {
    setEditingCategory(category)
    setInputValue(currentLimit ? String(currentLimit) : "")
  }

  function handlePrevMonth() {
    setCurrentDate((prev) => {
      const d = new Date(prev)
      d.setMonth(d.getMonth() - 1)
      return d
    })
  }

  function handleNextMonth() {
    setCurrentDate((prev) => {
      const d = new Date(prev)
      d.setMonth(d.getMonth() + 1)
      return d
    })
  }

  if (!mounted) return null

  const isLoading = loadingBudgets || loadingTx

  return (
    <div className="space-y-6 pb-10">
      {/* Cabeçalho */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold text-white tracking-tight flex items-center gap-2">
            <Landmark className="h-8 w-8 text-purple-400" />
            <span>Orçamentos de Gastos</span>
          </h1>
          <p className="text-neutral-400 text-sm mt-1">
            Defina limites mensais para cada categoria para controlar seus gastos de forma inteligente
          </p>
        </div>

        {/* Seletor de Mês */}
        <div className="flex items-center bg-neutral-900 border border-neutral-800 rounded-xl p-1 w-fit self-start sm:self-center">
          <Button
            variant="ghost"
            size="icon"
            onClick={handlePrevMonth}
            className="h-8 w-8 text-neutral-400 hover:text-white rounded-lg"
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <span className="text-xs font-semibold text-neutral-200 px-3 min-w-[120px] text-center capitalize">
            {currentMonthName}
          </span>
          <Button
            variant="ghost"
            size="icon"
            onClick={handleNextMonth}
            className="h-8 w-8 text-neutral-400 hover:text-white rounded-lg"
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Cards de Resumo */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card className="border-neutral-800 bg-neutral-900/30 backdrop-blur-md">
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-semibold uppercase tracking-wider text-neutral-500">
              Total Orçado
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-black text-white">{formatCurrency(totalOrcado)}</div>
            <p className="text-[10px] text-neutral-500 mt-1">Soma dos limites das categorias</p>
          </CardContent>
        </Card>

        <Card className="border-neutral-800 bg-neutral-900/30 backdrop-blur-md">
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-semibold uppercase tracking-wider text-neutral-500">
              Total Gasto
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-black text-rose-400">{formatCurrency(totalGasto)}</div>
            <p className="text-[10px] text-neutral-500 mt-1">Apenas despesas desse mês</p>
          </CardContent>
        </Card>

        <Card className="border-neutral-800 bg-neutral-900/30 backdrop-blur-md">
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-semibold uppercase tracking-wider text-neutral-500">
              Uso do Orçamento
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-1">
            <div className="text-2xl font-black text-purple-400">
              {totalOrcado > 0 ? Math.round((totalGasto / totalOrcado) * 100) : 0}%
            </div>
            <Progress
              value={totalOrcado > 0 ? Math.min((totalGasto / totalOrcado) * 100, 100) : 0}
              className="h-1.5 bg-neutral-800"
            />
          </CardContent>
        </Card>
      </div>

      {/* Tabela de Orçamentos das Categorias */}
      <Card className="border-neutral-800 bg-neutral-900/30 backdrop-blur-md">
        <CardHeader>
          <CardTitle className="text-lg font-bold text-white">Limites por Categoria</CardTitle>
          <CardDescription className="text-xs text-neutral-400">
            Clique na área do valor para definir ou editar o limite máximo de gastos por categoria
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex items-center justify-center py-16">
              <Loader2 className="h-8 w-8 animate-spin text-purple-500" />
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {CATEGORIES.filter((c) => c !== "Salário").map((category) => {
                const budget = budgets.find((b) => b.category === category)
                const limit = budget ? Number(budget.limit_amount) : 0
                const spent = expensesByCategory[category] || 0
                const percent = limit > 0 ? Math.min((spent / limit) * 100, 100) : 0
                const isOverBudget = spent > limit && limit > 0
                const isNearingLimit = spent > limit * 0.8 && spent <= limit && limit > 0

                return (
                  <div
                    key={category}
                    className="p-4 rounded-xl bg-neutral-900/50 border border-neutral-800/80 hover:border-neutral-700/60 transition-all flex flex-col justify-between gap-3 group"
                  >
                    <div className="flex items-start justify-between">
                      <div>
                        <h4 className="text-sm font-semibold text-white">{category}</h4>
                        <div className="flex items-center gap-1.5 mt-0.5">
                          <span className="text-[10px] text-neutral-500">Gasto: {formatCurrency(spent)}</span>
                          {limit > 0 && (
                            <>
                              <span className="text-neutral-600 text-[10px]">•</span>
                              <span
                                className={cn(
                                  "text-[10px] font-medium",
                                  isOverBudget
                                    ? "text-rose-400"
                                    : isNearingLimit
                                    ? "text-yellow-400"
                                    : "text-neutral-400"
                                )}
                              >
                                {isOverBudget ? "Estourou!" : `${Math.round((spent / limit) * 100)}%`}
                              </span>
                            </>
                          )}
                        </div>
                      </div>

                      {/* Input inline de Orçamento */}
                      <div className="text-right">
                        {editingCategory === category ? (
                          <div className="flex items-center gap-1">
                            <Input
                              type="number"
                              step="10"
                              placeholder="0,00"
                              value={inputValue}
                              onChange={(e) => setInputValue(e.target.value)}
                              className="w-24 h-8 text-xs bg-neutral-950 border-neutral-700 text-white placeholder:text-neutral-600"
                              onKeyDown={(e) => e.key === "Enter" && handleSaveBudget(category)}
                              autoFocus
                            />
                            <Button
                              size="icon"
                              variant="ghost"
                              onClick={() => handleSaveBudget(category)}
                              disabled={upsertBudgetMutation.isPending}
                              className="h-8 w-8 text-emerald-400 hover:text-emerald-300 hover:bg-emerald-950/20"
                            >
                              {upsertBudgetMutation.isPending ? (
                                <Loader2 className="h-3 w-3 animate-spin" />
                              ) : (
                                <Check className="h-4 w-4" />
                              )}
                            </Button>
                          </div>
                        ) : (
                          <div
                            onClick={() => handleEditClick(category, limit)}
                            className="cursor-pointer px-2.5 py-1 rounded-md border border-neutral-800 bg-neutral-950/30 hover:bg-neutral-800/40 hover:border-neutral-700 transition-all text-right"
                          >
                            <span className="text-[10px] text-neutral-500 block">Limite</span>
                            <span className={cn("text-xs font-bold", limit > 0 ? "text-purple-400" : "text-neutral-600")}>
                              {limit > 0 ? formatCurrency(limit) : "Definir"}
                            </span>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Barra de Progresso do Orçamento */}
                    {limit > 0 ? (
                      <div className="space-y-1">
                        <Progress
                          value={percent}
                          className={cn(
                            "h-1.5 bg-neutral-950",
                            isOverBudget
                              ? "bg-rose-500/10 [&>div]:bg-rose-500"
                              : isNearingLimit
                              ? "bg-yellow-500/10 [&>div]:bg-yellow-500"
                              : "bg-purple-500/10 [&>div]:bg-purple-500"
                          )}
                        />
                        <div className="flex items-center justify-between text-[9px] text-neutral-500">
                          <span>Disponível: {formatCurrency(Math.max(limit - spent, 0))}</span>
                          {isOverBudget && (
                            <span className="text-rose-400 flex items-center gap-0.5">
                              <AlertTriangle className="h-2.5 w-2.5" />
                              Excedido em {formatCurrency(spent - limit)}
                            </span>
                          )}
                        </div>
                      </div>
                    ) : (
                      <div className="h-1.5 bg-neutral-950 rounded-full border border-dashed border-neutral-800" />
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
