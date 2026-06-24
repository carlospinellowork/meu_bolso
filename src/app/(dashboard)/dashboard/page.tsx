"use client"

import * as React from "react"
import Link from "next/link"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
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
  Upload,
  Wallet,
  Trash2,
  Edit2,
  Check,
  X,
  Calculator,
  Coins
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
import { Input } from "@/components/ui/input"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Progress } from "@/components/ui/progress"
import { transactionService } from "@/services/transactions"
import { goalService } from "@/services/goals"
import { allocationService } from "@/services/allocations"
import { budgetService } from "@/services/budgets"
import { cn, formatCurrency, formatDate } from "@/lib/utils"
import type { Allocation } from "@/types"

export default function DashboardPage() {
  const [mounted, setMounted] = React.useState(false)
  const [isRestoring, setIsRestoring] = React.useState(false)
  const [newAllocDesc, setNewAllocDesc] = React.useState("")
  const [newAllocAmount, setNewAllocAmount] = React.useState("")
  const [editingAlloc, setEditingAlloc] = React.useState<Allocation | null>(null)
  const [editDesc, setEditDesc] = React.useState("")
  const [editAmount, setEditAmount] = React.useState("")
  const queryClient = useQueryClient()
  const fileInputRef = React.useRef<HTMLInputElement>(null)

  const [cdiTax, setCdiTax] = React.useState("10.5")
  const [desiredIncome, setDesiredIncome] = React.useState("1412")

  React.useEffect(() => {
    setMounted(true)
  }, [])

  const triggerFileInput = () => {
    fileInputRef.current?.click()
  }

  const handleExportBackup = () => {
    try {
      const backupData = {
        version: "1.2",
        backupDate: new Date().toISOString(),
        transactions,
        goals,
        allocations,
        budgets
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
      "ATENÇÃO: Ao restaurar um backup, todos os seus dados atuais (movimentações, metas e orçamentos) serão apagados e substituídos pelos dados do arquivo. Deseja prosseguir?"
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
        await allocationService.clearAllAllocations()
        await budgetService.clearAllBudgets()

        // Importar dados do backup
        if (parsed.transactions.length > 0) {
          await transactionService.importTransactions(parsed.transactions)
        }
        if (parsed.goals.length > 0) {
          await goalService.importGoals(parsed.goals)
        }
        if (parsed.allocations && parsed.allocations.length > 0) {
          await allocationService.importAllocations(parsed.allocations)
        }
        if (parsed.budgets && parsed.budgets.length > 0) {
          await budgetService.importBudgets(parsed.budgets)
        }

        // Forçar atualização do cache das consultas
        queryClient.invalidateQueries({ queryKey: ["transactions"] })
        queryClient.invalidateQueries({ queryKey: ["goals"] })
        queryClient.invalidateQueries({ queryKey: ["allocations"] })
        queryClient.invalidateQueries({ queryKey: ["budgets"] })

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

  // Buscar alocações do mês atual
  const currentAllocMonth = `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, "0")}`
  const { data: allocations = [], isLoading: loadingAllocs } = useQuery({
    queryKey: ["allocations", currentAllocMonth],
    queryFn: () => allocationService.getAllocations(currentAllocMonth),
  })

  // Buscar orçamentos do mês atual para backup
  const { data: budgets = [], isLoading: loadingBudgets } = useQuery({
    queryKey: ["budgets", currentAllocMonth],
    queryFn: () => budgetService.getBudgets(currentAllocMonth),
  })

  // Mutations para alocações
  const createAllocMutation = useMutation({
    mutationFn: (alloc: { description: string; amount: number; month: string }) =>
      allocationService.createAllocation(alloc),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["allocations"] })
      setNewAllocDesc("")
      setNewAllocAmount("")
    },
  })

  const updateAllocMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: { description?: string; amount?: number } }) =>
      allocationService.updateAllocation(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["allocations"] })
      setEditingAlloc(null)
    },
  })

  const deleteAllocMutation = useMutation({
    mutationFn: (id: string) => allocationService.deleteAllocation(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["allocations"] })
    },
  })

  function handleAddAllocation() {
    const desc = newAllocDesc.trim()
    const amt = parseFloat(newAllocAmount)
    if (!desc || isNaN(amt) || amt <= 0) return
    createAllocMutation.mutate({ description: desc, amount: amt, month: currentAllocMonth })
  }

  function handleSaveEditAllocation() {
    if (!editingAlloc) return
    const desc = editDesc.trim()
    const amt = parseFloat(editAmount)
    if (!desc || isNaN(amt) || amt <= 0) return
    updateAllocMutation.mutate({ id: editingAlloc.id, data: { description: desc, amount: amt } })
  }

  function startEditAllocation(alloc: Allocation) {
    setEditingAlloc(alloc)
    setEditDesc(alloc.description)
    setEditAmount(String(alloc.amount))
  }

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

  // Total já alocado do planejamento
  const totalAlocado = React.useMemo(() => {
    return allocations.reduce((acc, a) => acc + Number(a.amount), 0)
  }, [allocations])

  // Saldo livre (projetado - alocado)
  const saldoLivre = saldoProjetado - totalAlocado
  const percentAlocado = saldoProjetado > 0 ? Math.min((totalAlocado / saldoProjetado) * 100, 100) : 0

  // Valores de Metas Específicas
  const reservaEmergencia = React.useMemo(() => {
    const goal = goals.find((g) => g.title.toLowerCase().includes("reserva"))
    return goal ? Number(goal.current_amount) : 0
  }, [goals])

  // Total acumulado em todas as metas para comparar com a simulação do CDI
  const totalPoupadoMetas = React.useMemo(() => {
    return goals.reduce((acc, g) => acc + Number(g.current_amount), 0)
  }, [goals])

  // Dias restantes até o próximo salário de forma dinâmica
  const diasRestantes = React.useMemo(() => {
    const hoje = new Date()
    hoje.setHours(0, 0, 0, 0)
    
    // Tenta encontrar a última transação de receita da categoria 'Salário' para descobrir o dia padrão de recebimento
    const transacoesSalario = transactions.filter(
      (t) => t.type === "income" && (t.category.toLowerCase().includes("salário") || t.category.toLowerCase().includes("salario"))
    )

    let diaPagamento = 30 // Padrão dia 30 caso não encontre
    if (transacoesSalario.length > 0) {
      // Pega a data da transação mais recente de salário
      const datasValidas = transacoesSalario
        .map(t => new Date(t.transaction_date + 'T00:00:00'))
        .filter(d => !isNaN(d.getTime()))
      
      if (datasValidas.length > 0) {
        // Ordena pela data decrescente e pega o dia da mais recente
        datasValidas.sort((a, b) => b.getTime() - a.getTime())
        diaPagamento = datasValidas[0].getDate()
      }
    }

    // Calcular quando será o próximo dia do pagamento
    let anoAlvo = hoje.getFullYear()
    let mesAlvo = hoje.getMonth() // Mês atual (0-indexed)

    // Se o dia de hoje já passou do dia do pagamento do mês atual, o próximo será no mês seguinte
    if (hoje.getDate() >= diaPagamento) {
      mesAlvo += 1
      if (mesAlvo > 11) {
        mesAlvo = 0
        anoAlvo += 1
      }
    }

    // Ajusta o dia caso o mês de destino tenha menos dias do que o dia de pagamento desejado (ex: dia 31)
    const ultimoDiaMesAlvo = new Date(anoAlvo, mesAlvo + 1, 0).getDate()
    const diaAlvoFinal = Math.min(diaPagamento, ultimoDiaMesAlvo)
    
    const dataProximoPagamento = new Date(anoAlvo, mesAlvo, diaAlvoFinal, 0, 0, 0, 0)

    // Diferença em dias
    const diffTime = dataProximoPagamento.getTime() - hoje.getTime()
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24))
    
    return diffDays > 0 ? diffDays : 1
  }, [transactions])

  // Gasto diário seguro
  const gastoDiarioSeguro = React.useMemo(() => {
    if (saldoLivre <= 0) return 0
    return saldoLivre / diasRestantes
  }, [saldoLivre, diasRestantes])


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

  const isLoading = loadingTx || loadingGoals || loadingAllocs || loadingBudgets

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

      {/* Seção: Planejamento do Saldo */}
      <Card className="border-neutral-800 bg-neutral-900/30 backdrop-blur-md">
        <CardHeader className="pb-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <CardTitle className="text-lg font-bold text-white flex items-center gap-2">
                <Wallet className="h-5 w-5 text-cyan-400" />
                Planejamento do Saldo
              </CardTitle>
              <CardDescription className="text-xs text-neutral-400 mt-1">
                Distribua o saldo projetado de <strong className="text-cyan-300">{formatCurrency(saldoProjetado)}</strong> em gastos planejados para este mês.
              </CardDescription>
            </div>
            <div className="flex flex-col items-end gap-1 shrink-0">
              <span className={cn("text-lg font-bold", saldoLivre >= 0 ? "text-emerald-400" : "text-rose-400")}>
                {formatCurrency(saldoLivre)}
              </span>
              <span className="text-[10px] text-neutral-500">disponível para uso</span>
            </div>
          </div>

          {/* Progress bar */}
          <div className="mt-4 space-y-1.5">
            <div className="flex justify-between text-[10px] text-neutral-500">
              <span>Alocado: {formatCurrency(totalAlocado)}</span>
              <span>{Math.round(percentAlocado)}%</span>
            </div>
            <Progress
              value={percentAlocado}
              className="h-2 bg-neutral-800"
            />
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          {/* Formulário inline para adicionar item */}
          <div className="flex flex-col sm:flex-row gap-2">
            <Input
              placeholder="O que vai fazer? Ex: Bala, Presente..."
              value={newAllocDesc}
              onChange={(e) => setNewAllocDesc(e.target.value)}
              className="bg-neutral-950 border-neutral-800 text-white placeholder:text-neutral-600 focus:border-cyan-500 flex-1"
              onKeyDown={(e) => e.key === "Enter" && handleAddAllocation()}
            />
            <Input
              type="number"
              step="0.01"
              placeholder="Valor"
              value={newAllocAmount}
              onChange={(e) => setNewAllocAmount(e.target.value)}
              className="bg-neutral-950 border-neutral-800 text-white placeholder:text-neutral-600 focus:border-cyan-500 w-full sm:w-28"
              onKeyDown={(e) => e.key === "Enter" && handleAddAllocation()}
            />
            <Button
              onClick={handleAddAllocation}
              disabled={createAllocMutation.isPending || !newAllocDesc.trim() || !newAllocAmount}
              className="bg-cyan-600 hover:bg-cyan-500 text-white font-medium flex items-center justify-center gap-2 rounded-xl h-10 shrink-0"
            >
              {createAllocMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <PlusCircle className="h-4 w-4" />
              )}
              Adicionar
            </Button>
          </div>

          {/* Lista de alocações */}
          {allocations.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-8 text-center space-y-2">
              <Wallet className="h-8 w-8 text-neutral-700" />
              <p className="text-neutral-500 text-xs max-w-[250px]">
                Nenhum gasto planejado ainda. Adicione itens acima para planejar como usar o saldo.
              </p>
            </div>
          ) : (
            <div className="space-y-1 max-h-72 overflow-y-auto">
              {allocations.map((alloc) => (
                <div
                  key={alloc.id}
                  className="flex items-center justify-between py-2.5 px-3 rounded-lg hover:bg-neutral-800/30 transition-colors group border border-transparent hover:border-neutral-800"
                >
                  {editingAlloc?.id === alloc.id ? (
                    /* Modo de edição inline */
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 w-full">
                      <Input
                        value={editDesc}
                        onChange={(e) => setEditDesc(e.target.value)}
                        className="bg-neutral-950 border-neutral-700 text-white text-sm h-8 flex-1"
                        onKeyDown={(e) => e.key === "Enter" && handleSaveEditAllocation()}
                      />
                      <Input
                        type="number"
                        step="0.01"
                        value={editAmount}
                        onChange={(e) => setEditAmount(e.target.value)}
                        className="bg-neutral-950 border-neutral-700 text-white text-sm h-8 w-full sm:w-24"
                        onKeyDown={(e) => e.key === "Enter" && handleSaveEditAllocation()}
                      />
                      <div className="flex gap-1 shrink-0">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={handleSaveEditAllocation}
                          disabled={updateAllocMutation.isPending}
                          className="h-8 w-8 text-emerald-400 hover:text-emerald-300 hover:bg-emerald-950/20"
                        >
                          {updateAllocMutation.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => setEditingAlloc(null)}
                          className="h-8 w-8 text-neutral-400 hover:text-white hover:bg-neutral-800"
                        >
                          <X className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>
                  ) : (
                    /* Modo de visualização */
                    <>
                      <div className="min-w-0 pr-3">
                        <p className="text-sm font-medium text-white truncate">{alloc.description}</p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-sm font-bold text-cyan-300">
                          {formatCurrency(Number(alloc.amount))}
                        </span>
                        <div className="flex gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => startEditAllocation(alloc)}
                            className="h-7 w-7 text-neutral-400 hover:text-white hover:bg-neutral-800 rounded-md"
                          >
                            <Edit2 className="h-3 w-3" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => deleteAllocMutation.mutate(alloc.id)}
                            disabled={deleteAllocMutation.isPending}
                            className="h-7 w-7 text-neutral-400 hover:text-rose-400 hover:bg-rose-950/20 rounded-md"
                          >
                            <Trash2 className="h-3 w-3" />
                          </Button>
                        </div>
                      </div>
                    </>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Seção: Calculadoras Financeiras Inteligentes */}
      <div className="grid gap-4 md:grid-cols-2">
        {/* Calculadora 1: Gasto Seguro Diário */}
        <Card className="border-neutral-800 bg-neutral-900/30 backdrop-blur-md">
          <CardHeader>
            <CardTitle className="text-lg font-bold text-white flex items-center gap-2">
              <Calculator className="h-5 w-5 text-cyan-400" />
              Gasto Diário Seguro
            </CardTitle>
            <CardDescription className="text-xs text-neutral-400">
              Quanto você pode gastar livremente por dia até o próximo pagamento.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-col gap-1">
              <span className="text-[10px] text-neutral-500 uppercase tracking-wider">Limite diário sugerido</span>
              <span className={cn("text-3xl font-black", gastoDiarioSeguro > 0 ? "text-cyan-300" : "text-rose-400")}>
                {formatCurrency(gastoDiarioSeguro)}
              </span>
              <p className="text-[10px] text-neutral-400 mt-1">
                Calculado dividindo o saldo livre de <strong className="text-cyan-400">{formatCurrency(saldoLivre)}</strong> pelos <strong className="text-neutral-200">{diasRestantes} dias</strong> restantes até o próximo pagamento.
              </p>
            </div>
            
            <div className="p-3 rounded-lg bg-neutral-950/40 border border-neutral-800/80 text-[10px] text-neutral-400 leading-relaxed">
              💡 <strong>Dica:</strong> Se mantiver seus gastos extras abaixo desse limite diário, você garante que não ficará sem saldo antes do próximo salário cair!
            </div>
          </CardContent>
        </Card>

        {/* Calculadora 2: Simulador de Independência / Rendimento CDI */}
        <Card className="border-neutral-800 bg-neutral-900/30 backdrop-blur-md">
          <CardHeader>
            <CardTitle className="text-lg font-bold text-white flex items-center gap-2">
              <Coins className="h-5 w-5 text-yellow-400" />
              Simulador de Rendimento (CDI)
            </CardTitle>
            <CardDescription className="text-xs text-neutral-400">
              Quanto guardar para receber rendimento mensal do CDI.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-[10px] text-neutral-500 block mb-1">Rendimento Alvo (Mensal)</label>
                <Input
                  type="number"
                  value={desiredIncome}
                  onChange={(e) => setDesiredIncome(e.target.value)}
                  className="bg-neutral-950 border-neutral-800 text-white text-xs h-8 focus:border-yellow-500"
                  placeholder="Ex: 1412"
                />
              </div>
              <div>
                <label className="text-[10px] text-neutral-500 block mb-1">Taxa CDI (% a.a.)</label>
                <Input
                  type="number"
                  step="0.1"
                  value={cdiTax}
                  onChange={(e) => setCdiTax(e.target.value)}
                  className="bg-neutral-950 border-neutral-800 text-white text-xs h-8 focus:border-yellow-500"
                  placeholder="Ex: 10.5"
                />
              </div>
            </div>

            {/* Resultado do cálculo */}
            {(() => {
              const targetInc = parseFloat(desiredIncome) || 1412
              const cdiAnual = parseFloat(cdiTax) || 10.5
              
              // Rendimento líquido aproximado mensal (descontando ~17.5% de imposto de renda médio)
              const cdiMensalLiquido = (Math.pow(1 + cdiAnual / 100, 1 / 12) - 1) * 0.825
              const montanteNecessario = cdiMensalLiquido > 0 ? targetInc / cdiMensalLiquido : 0
              const progressoSimulacao = montanteNecessario > 0 ? Math.min((totalPoupadoMetas / montanteNecessario) * 100, 100) : 0

              return (
                <div className="space-y-3 pt-2">
                  <div className="flex justify-between items-baseline border-t border-neutral-900 pt-2.5">
                    <span className="text-[10px] text-neutral-400">Montante Necessário:</span>
                    <span className="text-sm font-bold text-yellow-400">{formatCurrency(montanteNecessario)}</span>
                  </div>
                  <div className="flex justify-between items-baseline">
                    <span className="text-[10px] text-neutral-400">Falta poupar:</span>
                    <span className="text-xs font-semibold text-neutral-300">
                      {formatCurrency(Math.max(montanteNecessario - totalPoupadoMetas, 0))}
                    </span>
                  </div>
                  
                  {/* Progresso visual contra as metas ativas */}
                  <div className="space-y-1">
                    <div className="flex justify-between text-[9px] text-neutral-500">
                      <span>Progresso (Metas Ativas vs Necessário)</span>
                      <span>{progressoSimulacao.toFixed(1)}%</span>
                    </div>
                    <Progress value={progressoSimulacao} className="h-1.5 bg-neutral-800 [&>div]:bg-yellow-500" />
                  </div>
                </div>
              )
            })()}
          </CardContent>
        </Card>
      </div>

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
            className="bg-neutral-900 border border-neutral-800 hover:bg-neutral-800 text-neutral-200 flex items-center justify-center gap-2 h-10 w-full sm:w-auto px-4"
            disabled={isLoading || isRestoring}
          >
            <Download className="h-4 w-4 text-purple-400" />
            Exportar Backup (JSON)
          </Button>

          <div className="relative w-full sm:w-auto">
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
              className="border-neutral-800 bg-transparent text-neutral-400 hover:bg-neutral-800 hover:text-white h-10 w-full sm:w-auto px-4 flex items-center justify-center gap-2"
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
