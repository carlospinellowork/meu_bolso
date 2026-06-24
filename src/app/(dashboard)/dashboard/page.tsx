"use client"

import * as React from "react"
import Link from "next/link"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import {
  TrendingUp,
  TrendingDown,
  DollarSign,
  ArrowUpDown,
  PlusCircle,
  PiggyBank,
  Calendar,
  Loader2,
  AlertCircle,
  ShieldCheck,
  Download,
  Upload
} from "lucide-react"
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend
} from "recharts"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { transactionService } from "@/services/transactions"
import { goalService } from "@/services/goals"
import { cn, formatCurrency, formatDate } from "@/lib/utils"

export default function DashboardPage() {
  const [mounted, setMounted] = React.useState(false)
  const [isRestoring, setIsRestoring] = React.useState(false)
  const queryClient = useQueryClient()
  const fileInputRef = React.useRef<HTMLInputElement>(null)

  React.useEffect(() => {
    setMounted(true)
  }, [])

  const triggerFileInput = () => {
    fileInputRef.current?.click()
  }

  const handleExportBackup = () => {
    try {
      const backupData = {
        version: "1.0",
        backupDate: new Date().toISOString(),
        transactions,
        goals
      }
      
      const jsonString = JSON.stringify(backupData, null, 2)
      const blob = new Blob([jsonString], { type: "application/json" })
      const url = URL.createObjectURL(blob)
      
      const downloadAnchor = document.createElement('a')
      downloadAnchor.setAttribute("href", url)
      downloadAnchor.setAttribute("download", `meu_bolso_backup_${new Date().toISOString().split('T')[0]}.json`)
      document.body.appendChild(downloadAnchor)
      downloadAnchor.click()
      downloadAnchor.remove()
      URL.revokeObjectURL(url)
    } catch (err) {
      alert("Erro ao exportar backup.")
    }
  }

  const handleImportBackup = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return

    const confirmRestore = confirm(
      "ATENÇÃO: Ao restaurar um backup, todos os seus dados atuais (movimentações e metas) serão apagados e substituídos pelos dados do arquivo. Deseja prosseguir?"
    )
    if (!confirmRestore) {
      event.target.value = ""
      return
    }

    setIsRestoring(true)
    const reader = new FileReader()

    reader.onload = async (e) => {
      try {
        const text = e.target?.result as string
        const parsed = JSON.parse(text)

        if (!parsed.transactions || !parsed.goals || !Array.isArray(parsed.transactions) || !Array.isArray(parsed.goals)) {
          throw new Error("Arquivo de backup inválido.")
        }

        // Limpar dados existentes no Supabase
        await transactionService.clearAllTransactions()
        await goalService.clearAllGoals()

        // Importar dados do backup
        if (parsed.transactions.length > 0) {
          await transactionService.importTransactions(parsed.transactions)
        }
        if (parsed.goals.length > 0) {
          await goalService.importGoals(parsed.goals)
        }

        // Forçar atualização do cache das consultas
        queryClient.invalidateQueries({ queryKey: ["transactions"] })
        queryClient.invalidateQueries({ queryKey: ["goals"] })

        alert("Backup restaurado com sucesso!")
      } catch (err: any) {
        alert(err.message || "Erro ao importar backup. Verifique se o arquivo está correto.")
      } finally {
        setIsRestoring(false)
        event.target.value = ""
      }
    }

    reader.readAsText(file)
  }

  // Buscar todas as movimentações e metas do usuário
  const { data: transactions = [], isLoading: loadingTx, error: txError } = useQuery({
    queryKey: ["transactions"],
    queryFn: () => transactionService.getTransactions(),
  })

  const { data: goals = [], isLoading: loadingGoals, error: goalsError } = useQuery({
    queryKey: ["goals"],
    queryFn: () => goalService.getGoals(),
  })

  // 1. Cálculos de Saldo e Totais
  const now = new Date()
  const currentYear = now.getFullYear()
  const currentMonth = now.getMonth() + 1
  const currentMonthStr = `${currentYear}-${String(currentMonth).padStart(2, "0")}`

  // Calcular mês seguinte (para despesas que vencem no início do próximo mês)
  const nextMonthDate = new Date(currentYear, currentMonth) // month is 0-indexed, so currentMonth = next month
  const nextMonthStr = `${nextMonthDate.getFullYear()}-${String(nextMonthDate.getMonth() + 1).padStart(2, "0")}`
  const nextMonthName = nextMonthDate.toLocaleString("pt-BR", { month: "long" })

  // Receita Total do Mês Atual
  const receitaMes = React.useMemo(() => {
    return transactions
      .filter((t) => t.type === "income" && t.transaction_date.startsWith(currentMonthStr))
      .reduce((acc, t) => acc + Number(t.amount), 0)
  }, [transactions, currentMonthStr])

  // Despesa Total do Mês Atual
  const despesaMes = React.useMemo(() => {
    return transactions
      .filter((t) => t.type === "expense" && t.transaction_date.startsWith(currentMonthStr))
      .reduce((acc, t) => acc + Number(t.amount), 0)
  }, [transactions, currentMonthStr])

  // Despesas do Próximo Mês (contas pagas com a receita do mês atual)
  const despesaProxMes = React.useMemo(() => {
    return transactions
      .filter((t) => t.type === "expense" && t.transaction_date.startsWith(nextMonthStr))
      .reduce((acc, t) => acc + Number(t.amount), 0)
  }, [transactions, nextMonthStr])

  // Saldo do Mês Atual (receita - despesas do mês)
  const saldoMes = receitaMes - despesaMes

  // Saldo Projetado: receita deste mês - despesas deste mês - despesas do mês seguinte
  // Representa o que realmente sobra após pagar as contas do próximo mês
  const saldoProjetado = receitaMes - despesaMes - despesaProxMes

  // Valores de Metas Específicas
  const reservaEmergencia = React.useMemo(() => {
    const goal = goals.find((g) => g.title.toLowerCase().includes("reserva"))
    return goal ? Number(goal.current_amount) : 0
  }, [goals])


  // 2. Gráfico Mensal de Receitas e Despesas (últimos 6 meses)
  const chartData = React.useMemo(() => {
    const monthNames = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"]
    const data = []

    for (let i = 5; i >= 0; i--) {
      const d = new Date()
      d.setMonth(d.getMonth() - i)
      const year = d.getFullYear()
      const month = d.getMonth() + 1
      const monthKey = `${year}-${String(month).padStart(2, "0")}`

      const inc = transactions
        .filter((t) => t.type === "income" && t.transaction_date.startsWith(monthKey))
        .reduce((sum, t) => sum + Number(t.amount), 0)

      const exp = transactions
        .filter((t) => t.type === "expense" && t.transaction_date.startsWith(monthKey))
        .reduce((sum, t) => sum + Number(t.amount), 0)

      data.push({
        name: `${monthNames[d.getMonth()]}`,
        Receitas: inc,
        Despesas: exp,
      })
    }
    return data
  }, [transactions])

  // 3. Últimas 5 Movimentações
  const recentTransactions = React.useMemo(() => {
    return [...transactions].slice(0, 5)
  }, [transactions])

  const isLoading = loadingTx || loadingGoals

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[50vh] space-y-4">
        <Loader2 className="h-8 w-8 animate-spin text-purple-500" />
        <p className="text-neutral-400 text-sm">Carregando dados financeiros...</p>
      </div>
    )
  }

  if (txError || goalsError) {
    return (
      <div className="p-4 bg-red-950/20 border border-red-500/20 rounded-xl flex gap-3 text-red-200 text-sm max-w-xl mx-auto mt-12">
        <AlertCircle className="h-5 w-5 text-red-400 shrink-0 mt-0.5" />
        <div>
          <h4 className="font-bold">Erro ao carregar dados</h4>
          <p className="mt-1 text-neutral-400">Verifique suas credenciais de conexão com o Supabase e tente novamente.</p>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6 pb-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-white">Meu Painel</h1>
          <p className="text-neutral-400 text-sm mt-0.5">Visão geral do seu fluxo de caixa e progresso financeiro.</p>
        </div>
        <div className="flex gap-3">
          <Link href="/transacoes">
            <Button className="bg-purple-600 hover:bg-purple-500 text-white font-medium flex items-center gap-2 rounded-xl shadow-lg shadow-purple-600/10">
              <PlusCircle className="h-4.5 w-4.5" />
              Nova Movimentação
            </Button>
          </Link>
        </div>
      </div>

      {/* Cards Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-4">
        {/* Card: Saldo do Mês */}
        <Card className="border-neutral-800 bg-neutral-900/30 backdrop-blur-md relative overflow-hidden">
          <div className={`absolute top-0 left-0 right-0 h-1 ${saldoMes >= 0 ? "bg-gradient-to-r from-purple-500 to-pink-500" : "bg-red-500"}`} />
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-[10px] font-semibold text-neutral-400 uppercase tracking-wider">Saldo do Mês</CardTitle>
            <DollarSign className="h-4 w-4 text-purple-400" />
          </CardHeader>
          <CardContent>
            <div className={`text-xl lg:text-2xl font-bold ${saldoMes >= 0 ? "text-white" : "text-rose-400"}`}>{formatCurrency(saldoMes)}</div>
            <p className="text-neutral-500 text-[10px] mt-1">Receitas − Despesas de {now.toLocaleString("pt-BR", { month: "long" })}</p>
          </CardContent>
        </Card>

        {/* Card: Receitas do Mês */}
        <Card className="border-neutral-800 bg-neutral-900/30 backdrop-blur-md relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-1 bg-emerald-500" />
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-[10px] font-semibold text-neutral-400 uppercase tracking-wider">Receitas do Mês</CardTitle>
            <TrendingUp className="h-4 w-4 text-emerald-400" />
          </CardHeader>
          <CardContent>
            <div className="text-xl lg:text-2xl font-bold text-white">{formatCurrency(receitaMes)}</div>
            <p className="text-neutral-500 text-[10px] mt-1">Entradas em {now.toLocaleString("pt-BR", { month: "long" })}</p>
          </CardContent>
        </Card>

        {/* Card: Despesas do Mês */}
        <Card className="border-neutral-800 bg-neutral-900/30 backdrop-blur-md relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-1 bg-rose-500" />
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-[10px] font-semibold text-neutral-400 uppercase tracking-wider">Despesas do Mês</CardTitle>
            <TrendingDown className="h-4 w-4 text-rose-400" />
          </CardHeader>
          <CardContent>
            <div className="text-xl lg:text-2xl font-bold text-white">{formatCurrency(despesaMes)}</div>
            <p className="text-neutral-500 text-[10px] mt-1">Saídas em {now.toLocaleString("pt-BR", { month: "long" })}</p>
          </CardContent>
        </Card>

        {/* Card: Despesas Próximo Mês */}
        <Card className="border-neutral-800 bg-neutral-900/30 backdrop-blur-md relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-1 bg-orange-500" />
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-[10px] font-semibold text-neutral-400 uppercase tracking-wider">Despesas Próx. Mês</CardTitle>
            <Calendar className="h-4 w-4 text-orange-400" />
          </CardHeader>
          <CardContent>
            <div className="text-xl lg:text-2xl font-bold text-white">{formatCurrency(despesaProxMes)}</div>
            <p className="text-neutral-500 text-[10px] mt-1">Contas de {nextMonthName} pagas com este salário</p>
          </CardContent>
        </Card>

        {/* Card: Reserva de Emergência */}
        <Card className="border-neutral-800 bg-neutral-900/30 backdrop-blur-md relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-1 bg-amber-500" />
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-[10px] font-semibold text-neutral-400 uppercase tracking-wider">Reserva Guardada</CardTitle>
            <PiggyBank className="h-4 w-4 text-amber-400" />
          </CardHeader>
          <CardContent>
            <div className="text-xl lg:text-2xl font-bold text-white">{formatCurrency(reservaEmergencia)}</div>
            <p className="text-neutral-500 text-[10px] mt-1">Reserva de Emergência</p>
          </CardContent>
        </Card>

        {/* Card: Saldo Projetado */}
        <Card className="border-neutral-800 bg-neutral-900/30 backdrop-blur-md relative overflow-hidden">
          <div className={`absolute top-0 left-0 right-0 h-1 ${saldoProjetado >= 0 ? "bg-gradient-to-r from-cyan-500 to-blue-500" : "bg-red-500"}`} />
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-[10px] font-semibold text-neutral-400 uppercase tracking-wider">Saldo Projetado</CardTitle>
            <ArrowUpDown className="h-4 w-4 text-cyan-400" />
          </CardHeader>
          <CardContent>
            <div className={`text-xl lg:text-2xl font-bold ${saldoProjetado >= 0 ? "text-cyan-300" : "text-rose-400"}`}>{formatCurrency(saldoProjetado)}</div>
            <p className="text-neutral-500 text-[10px] mt-1">Sobra após pagar contas de {nextMonthName}</p>
          </CardContent>
        </Card>
      </div>

      {/* Main Section Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Chart Column */}
        <Card className="lg:col-span-2 border-neutral-800 bg-neutral-900/30 backdrop-blur-md">
          <CardHeader className="flex flex-row items-center justify-between pb-6">
            <div>
              <CardTitle className="text-lg font-bold text-white">Evolução Mensal</CardTitle>
              <CardDescription className="text-xs text-neutral-400">Receitas vs Despesas nos últimos 6 meses</CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <div className="h-80 w-full">
              {mounted ? (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                    <defs>
                      <linearGradient id="colorInc" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#10b981" stopOpacity={0.2}/>
                        <stop offset="95%" stopColor="#10b981" stopOpacity={0}/>
                      </linearGradient>
                      <linearGradient id="colorExp" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#f43f5e" stopOpacity={0.2}/>
                        <stop offset="95%" stopColor="#f43f5e" stopOpacity={0}/>
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#262626" vertical={false} />
                    <XAxis dataKey="name" stroke="#737373" fontSize={11} tickLine={false} axisLine={false} />
                    <YAxis stroke="#737373" fontSize={11} tickLine={false} axisLine={false} tickFormatter={(v) => `R$ ${v}`} />
                    <Tooltip
                      contentStyle={{ backgroundColor: "#171717", borderColor: "#262626", borderRadius: "12px", color: "#fff" }}
                      formatter={(v) => [formatCurrency(Number(v)), ""]}
                    />
                    <Legend verticalAlign="top" height={36} iconType="circle" wrapperStyle={{ fontSize: 12, color: "#a3a3a3" }} />
                    <Area type="monotone" dataKey="Receitas" stroke="#10b981" strokeWidth={2} fillOpacity={1} fill="url(#colorInc)" />
                    <Area type="monotone" dataKey="Despesas" stroke="#f43f5e" strokeWidth={2} fillOpacity={1} fill="url(#colorExp)" />
                  </AreaChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-full flex items-center justify-center text-neutral-600 text-sm">Carregando gráfico...</div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Recent Transactions Column */}
        <Card className="border-neutral-800 bg-neutral-900/30 backdrop-blur-md flex flex-col">
          <CardHeader className="pb-4">
            <div className="flex justify-between items-center">
              <div>
                <CardTitle className="text-lg font-bold text-white">Últimas Atividades</CardTitle>
                <CardDescription className="text-xs text-neutral-400">Suas transações mais recentes</CardDescription>
              </div>
              <Link href="/transacoes" className="text-xs text-purple-400 hover:text-purple-300 transition-colors font-medium">
                Ver todas
              </Link>
            </div>
          </CardHeader>
          <CardContent className="flex-1 overflow-auto">
            {recentTransactions.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 text-center space-y-3">
                <ArrowUpDown className="h-8 w-8 text-neutral-600" />
                <p className="text-neutral-500 text-xs max-w-[200px]">Nenhuma movimentação registrada neste mês.</p>
              </div>
            ) : (
              <div className="space-y-4">
                {recentTransactions.map((tx) => (
                  <div key={tx.id} className="flex justify-between items-center py-2.5 border-b border-neutral-800/60 last:border-b-0">
                    <div className="min-w-0 pr-4">
                      <p className="text-sm font-semibold text-white truncate">{tx.description}</p>
                      <div className="flex items-center gap-2 mt-0.5">
                        <span className="text-[10px] bg-neutral-800 text-neutral-400 py-0.5 px-2 rounded-full">
                          {tx.category}
                        </span>
                        <span className="text-[10px] text-neutral-500">
                          {formatDate(tx.transaction_date)}
                        </span>
                      </div>
                    </div>
                    <div className={cn(
                      "text-sm font-bold text-right shrink-0",
                      tx.type === "income" ? "text-emerald-400" : "text-rose-400"
                    )}>
                      {tx.type === "income" ? "+" : "-"} {formatCurrency(Number(tx.amount))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

      </div>

      {/* Seção de Backup e Segurança */}
      <Card className="border-neutral-800 bg-neutral-900/30 backdrop-blur-md">
        <CardHeader>
          <CardTitle className="text-lg font-bold text-white flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-purple-400" />
            Backup e Segurança de Dados
          </CardTitle>
          <CardDescription className="text-xs text-neutral-400">
            Baixe uma cópia de segurança dos seus dados locais ou restaure um backup existente.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col sm:flex-row gap-4">
          <Button
            onClick={handleExportBackup}
            className="bg-neutral-900 border border-neutral-800 hover:bg-neutral-800 text-neutral-200 flex items-center gap-2 h-9.5 px-4"
            disabled={isLoading || isRestoring}
          >
            <Download className="h-4 w-4 text-purple-400" />
            Exportar Backup (JSON)
          </Button>

          <div className="relative">
            <input
              type="file"
              accept=".json"
              onChange={handleImportBackup}
              className="hidden"
              ref={fileInputRef}
              disabled={isRestoring}
            />
            <Button
              variant="outline"
              className="border-neutral-800 bg-transparent text-neutral-400 hover:bg-neutral-800 hover:text-white h-9.5 px-4"
              onClick={triggerFileInput}
              disabled={isRestoring}
            >
              {isRestoring ? (
                <Loader2 className="h-4 w-4 animate-spin text-purple-500" />
              ) : (
                <Upload className="h-4 w-4 text-purple-400" />
              )}
              Restaurar Backup
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
