"use client"

import * as React from "react"
import { useQuery } from "@tanstack/react-query"
import { BarChart3, Calendar, Loader2, AlertCircle, PieChart as PieIcon, TrendingUp, DollarSign } from "lucide-react"
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  CartesianGrid
} from "recharts"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { transactionService } from "@/services/transactions"
import { formatCurrency } from "@/lib/utils"

// Cores harmoniosas para os gráficos
const COLORS = [
  "#a855f7", // Purple
  "#3b82f6", // Blue
  "#06b6d4", // Cyan
  "#10b981", // Emerald
  "#eab308", // Yellow
  "#f97316", // Orange
  "#ef4444", // Red
  "#ec4899", // Pink
  "#6366f1", // Indigo
  "#14b8a6", // Teal
  "#84cc16", // Lime
  "#f43f5e", // Rose
]

export default function RelatoriosPage() {
  const [mounted, setMounted] = React.useState(false)
  const now = new Date()
  const currentMonthStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`
  const [filterMonth, setFilterMonth] = React.useState<string>(currentMonthStr)

  React.useEffect(() => {
    setMounted(true)
  }, [])

  // Buscar todas as movimentações (sem filtro de data inicialmente para podermos agrupar por meses)
  const { data: allTransactions = [], isLoading, error } = useQuery({
    queryKey: ["transactions", "all-reports"],
    queryFn: () => transactionService.getTransactions(),
  })

  // 1. Filtrar transações do mês selecionado
  const monthlyTransactions = React.useMemo(() => {
    if (!filterMonth) return allTransactions
    return allTransactions.filter((t) => t.transaction_date.startsWith(filterMonth))
  }, [allTransactions, filterMonth])

  // 2. Receita vs Despesa do mês selecionado
  const totalsData = React.useMemo(() => {
    const income = monthlyTransactions
      .filter((t) => t.type === "income")
      .reduce((sum, t) => sum + Number(t.amount), 0)

    const expense = monthlyTransactions
      .filter((t) => t.type === "expense")
      .reduce((sum, t) => sum + Number(t.amount), 0)

    return [
      { name: "Receitas", value: income, color: "#10b981" },
      { name: "Despesas", value: expense, color: "#f43f5e" }
    ]
  }, [monthlyTransactions])

  const totalIncome = totalsData[0].value
  const totalExpense = totalsData[1].value

  // 3. Gastos por Categoria (Mês Selecionado)
  const categoryData = React.useMemo(() => {
    const categories: Record<string, number> = {}
    
    monthlyTransactions
      .filter((t) => t.type === "expense")
      .forEach((t) => {
        categories[t.category] = (categories[t.category] || 0) + Number(t.amount)
      })

    return Object.entries(categories)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value)
  }, [monthlyTransactions])

  // 4. Top Categorias de Gastos (Mês Selecionado) com Porcentagem
  const topCategories = React.useMemo(() => {
    const totalExp = categoryData.reduce((sum, c) => sum + c.value, 0)
    return categoryData.map((c, index) => ({
      ...c,
      percentage: totalExp > 0 ? Math.round((c.value / totalExp) * 100) : 0,
      color: COLORS[index % COLORS.length]
    }))
  }, [categoryData])

  // 5. Evolução Mensal (Últimos 6 meses)
  const evolutionData = React.useMemo(() => {
    const monthNames = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"]
    const data = []

    for (let i = 5; i >= 0; i--) {
      const d = new Date()
      d.setMonth(d.getMonth() - i)
      const year = d.getFullYear()
      const month = d.getMonth() + 1
      const monthKey = `${year}-${String(month).padStart(2, "0")}`

      const inc = allTransactions
        .filter((t) => t.type === "income" && t.transaction_date.startsWith(monthKey))
        .reduce((sum, t) => sum + Number(t.amount), 0)

      const exp = allTransactions
        .filter((t) => t.type === "expense" && t.transaction_date.startsWith(monthKey))
        .reduce((sum, t) => sum + Number(t.amount), 0)

      data.push({
        name: `${monthNames[d.getMonth()]}`,
        Receitas: inc,
        Despesas: exp,
      })
    }
    return data
  }, [allTransactions])

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[50vh] space-y-4">
        <Loader2 className="h-8 w-8 animate-spin text-purple-500" />
        <p className="text-neutral-400 text-sm">Gerando relatórios e estatísticas...</p>
      </div>
    )
  }

  if (error) {
    return (
      <div className="p-4 bg-red-950/20 border border-red-500/20 rounded-xl flex gap-3 text-red-200 text-sm max-w-xl mx-auto mt-12">
        <AlertCircle className="h-5 w-5 text-red-400 shrink-0 mt-0.5" />
        <div>
          <h4 className="font-bold">Erro ao carregar relatórios</h4>
          <p className="mt-1 text-neutral-400">Verifique a conexão de dados com o Supabase e tente novamente.</p>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6 pb-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-white">Relatórios</h1>
          <p className="text-neutral-400 text-sm mt-0.5">Análise analítica de gastos, fluxo de caixa e evolução financeira.</p>
        </div>
        
        {/* Seletor de Mês */}
        <div className="relative flex items-center w-full md:w-44 shrink-0">
          <Calendar className="absolute left-3 h-4 w-4 text-neutral-500 pointer-events-none" />
          <input
            type="month"
            value={filterMonth}
            onChange={(e) => setFilterMonth(e.target.value)}
            className="w-full pl-9 pr-3 py-1.5 text-sm bg-neutral-900 border border-neutral-800 rounded-xl text-white outline-none focus:border-purple-500 transition-colors"
          />
        </div>
      </div>

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        
        {/* Gráfico 1: Gastos por Categoria */}
        <Card className="border-neutral-800 bg-neutral-900/30 backdrop-blur-md">
          <CardHeader>
            <CardTitle className="text-lg font-bold text-white flex items-center gap-2">
              <PieIcon className="h-4 w-4 text-purple-400" />
              Gastos por Categoria
            </CardTitle>
            <CardDescription className="text-xs text-neutral-400">Distribuição percentual das despesas no mês selecionado</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col items-center justify-center min-h-[300px]">
            {topCategories.length === 0 ? (
              <div className="text-neutral-500 text-sm py-12">Nenhuma despesa registrada neste período.</div>
            ) : mounted ? (
              <div className="w-full h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={topCategories}
                      cx="50%"
                      cy="50%"
                      innerRadius={60}
                      outerRadius={90}
                      paddingAngle={4}
                      dataKey="value"
                    >
                      {topCategories.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{ backgroundColor: "#171717", borderColor: "#262626", borderRadius: "12px", color: "#fff" }}
                      formatter={(value) => [formatCurrency(Number(value)), "Total"]}
                    />
                    <Legend verticalAlign="bottom" height={36} iconType="circle" wrapperStyle={{ fontSize: 11, color: "#a3a3a3" }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="text-neutral-600 text-sm">Carregando gráfico de categorias...</div>
            )}
          </CardContent>
        </Card>

        {/* Gráfico 2: Receita x Despesa (Proporção) */}
        <Card className="border-neutral-800 bg-neutral-900/30 backdrop-blur-md">
          <CardHeader>
            <CardTitle className="text-lg font-bold text-white flex items-center gap-2">
              <DollarSign className="h-4 w-4 text-purple-400" />
              Receita x Despesa
            </CardTitle>
            <CardDescription className="text-xs text-neutral-400">Comparação direta do total recebido versus despesas</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col items-center justify-center min-h-[300px]">
            {totalIncome === 0 && totalExpense === 0 ? (
              <div className="text-neutral-500 text-sm py-12">Sem movimentações financeiras registradas neste período.</div>
            ) : mounted ? (
              <div className="w-full h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={[{ name: "Lançamentos", Receita: totalIncome, Despesa: totalExpense }]}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#262626" vertical={false} />
                    <XAxis dataKey="name" stroke="#737373" fontSize={11} tickLine={false} axisLine={false} />
                    <YAxis stroke="#737373" fontSize={11} tickLine={false} axisLine={false} tickFormatter={(v) => `R$ ${v}`} />
                    <Tooltip
                      contentStyle={{ backgroundColor: "#171717", borderColor: "#262626", borderRadius: "12px", color: "#fff" }}
                      formatter={(value) => [formatCurrency(Number(value)), ""]}
                    />
                    <Legend iconType="circle" wrapperStyle={{ fontSize: 12, color: "#a3a3a3" }} />
                    <Bar dataKey="Receita" fill="#10b981" radius={[8, 8, 0, 0]} maxBarSize={60} />
                    <Bar dataKey="Despesa" fill="#f43f5e" radius={[8, 8, 0, 0]} maxBarSize={60} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="text-neutral-600 text-sm">Carregando gráfico de proporções...</div>
            )}
          </CardContent>
        </Card>

        {/* Gráfico 3: Evolução Mensal (Fluxo de Caixa) */}
        <Card className="border-neutral-800 bg-neutral-900/30 backdrop-blur-md lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-lg font-bold text-white flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-purple-400" />
              Histórico de Evolução Mensal
            </CardTitle>
            <CardDescription className="text-xs text-neutral-400">Desempenho de receitas e despesas nos últimos 6 meses</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-72 w-full">
              {mounted ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={evolutionData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#262626" vertical={false} />
                    <XAxis dataKey="name" stroke="#737373" fontSize={11} tickLine={false} axisLine={false} />
                    <YAxis stroke="#737373" fontSize={11} tickLine={false} axisLine={false} tickFormatter={(v) => `R$ ${v}`} />
                    <Tooltip
                      contentStyle={{ backgroundColor: "#171717", borderColor: "#262626", borderRadius: "12px", color: "#fff" }}
                      formatter={(v) => [formatCurrency(Number(v)), ""]}
                    />
                    <Legend iconType="circle" wrapperStyle={{ fontSize: 12, color: "#a3a3a3" }} />
                    <Bar dataKey="Receitas" fill="#10b981" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="Despesas" fill="#f43f5e" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-full flex items-center justify-center text-neutral-600 text-sm">Carregando evolução mensal...</div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Tabela de Top Categorias */}
        <Card className="border-neutral-800 bg-neutral-900/30 backdrop-blur-md lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-lg font-bold text-white flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-purple-400" />
              Ranking de Gastos por Categoria
            </CardTitle>
            <CardDescription className="text-xs text-neutral-400">Classificação das despesas com maior participação no orçamento</CardDescription>
          </CardHeader>
          <CardContent>
            {topCategories.length === 0 ? (
              <div className="text-neutral-500 text-sm py-6 text-center">Nenhum gasto mapeado neste mês.</div>
            ) : (
              <div className="space-y-4">
                {topCategories.map((cat, index) => (
                  <div key={cat.name} className="space-y-1">
                    <div className="flex justify-between items-center text-sm font-medium">
                      <div className="flex items-center gap-2">
                        <div className="h-3 w-3 rounded-full" style={{ backgroundColor: cat.color }} />
                        <span className="text-white">{cat.name}</span>
                      </div>
                      <div className="flex items-center gap-4">
                        <span className="text-neutral-400">{cat.percentage}%</span>
                        <span className="text-white font-bold">{formatCurrency(cat.value)}</span>
                      </div>
                    </div>
                    {/* Linha de progresso visual */}
                    <div className="h-1.5 w-full bg-neutral-950 border border-neutral-900 rounded-full overflow-hidden">
                      <div 
                        className="h-full rounded-full transition-all duration-300"
                        style={{ 
                          width: `${cat.percentage}%`,
                          backgroundColor: cat.color
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

      </div>
    </div>
  )
}
