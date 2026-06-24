"use client"

import * as React from "react"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import * as z from "zod"
import { 
  PlusCircle, 
  Edit2, 
  Trash2, 
  ArrowUpDown, 
  Filter, 
  Calendar, 
  Tag, 
  Loader2, 
  AlertCircle,
  TrendingUp,
  TrendingDown,
  Repeat
} from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Form,
  FormControl,
  FormField,
  FormDescription,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent } from "@/components/ui/card"
import { transactionService } from "@/services/transactions"
import { CATEGORIES, Transaction, TransactionType } from "@/types"
import { createClient } from "@/lib/supabase/client"
import { formatCurrency, formatDate } from "@/lib/utils"
// Schema Zod para validação do formulário
const formSchema = z.object({
  description: z.string().min(1, "A descrição é obrigatória"),
  amount: z.coerce.number().positive("O valor deve ser maior que zero"),
  type: z.enum(["income", "expense"]),
  category: z.string().min(1, "Selecione uma categoria"),
  transaction_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida"),
  is_recurring: z.boolean().optional(),
  repeat_months: z.coerce.number().optional(),
})

const replicateSchema = z.object({
  source_month: z.string().regex(/^\d{4}-\d{2}$/, "Mês inválido"),
  type: z.enum(["expense", "income", "all"]),
  repeat_months: z.coerce.number().min(1).max(24),
})

type FormValues = z.infer<typeof formSchema>

export default function TransacoesPage() {
  const queryClient = useQueryClient()

  // Filtros ativos
  const now = new Date()
  const currentMonthStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`
  const [filterMonth, setFilterMonth] = React.useState<string>(currentMonthStr)
  const [filterCategory, setFilterCategory] = React.useState<string>("all")

  // Estado dos Modais
  const [isFormOpen, setIsFormOpen] = React.useState(false)
  const [editingTransaction, setEditingTransaction] = React.useState<Transaction | null>(null)
  const [deleteConfirmId, setDeleteConfirmId] = React.useState<string | null>(null)
  const [repeatingTx, setRepeatingTx] = React.useState<Transaction | null>(null)
  const [isReplicateOpen, setIsReplicateOpen] = React.useState(false)

  // Consulta de movimentações via React Query
  const { data: transactions = [], isLoading, error } = useQuery({
    queryKey: ["transactions", filterMonth, filterCategory],
    queryFn: () => transactionService.getTransactions(filterMonth, filterCategory),
  })

  // Formulário
  const form = useForm<any>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      description: "",
      amount: 0,
      type: "expense",
      category: "",
      transaction_date: now.toISOString().split("T")[0],
      is_recurring: false,
      repeat_months: 2,
    },
  })

  const replicateForm = useForm<any>({
    resolver: zodResolver(replicateSchema),
    defaultValues: {
      source_month: filterMonth,
      type: "expense",
      repeat_months: 12,
    },
  })

  // Sincroniza o mês de origem ao abrir o modal de replicação
  React.useEffect(() => {
    if (isReplicateOpen) {
      replicateForm.setValue("source_month", filterMonth)
    }
  }, [isReplicateOpen, filterMonth, replicateForm])

  // Sincroniza formulário ao editar
  React.useEffect(() => {
    if (editingTransaction) {
      form.reset({
        description: editingTransaction.description,
        amount: Number(editingTransaction.amount),
        type: editingTransaction.type,
        category: editingTransaction.category,
        transaction_date: editingTransaction.transaction_date,
        is_recurring: false,
        repeat_months: 2,
      })
    } else {
      form.reset({
        description: "",
        amount: 0,
        type: "expense",
        category: "",
        transaction_date: now.toISOString().split("T")[0],
        is_recurring: false,
        repeat_months: 2,
      })
    }
  }, [editingTransaction, form])

  // Mutação para criar movimentação
  const createMutation = useMutation({
    mutationFn: ({ values, repeatMonths }: { values: any; repeatMonths?: number }) => 
      transactionService.createTransaction(values, repeatMonths),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["transactions"] })
      setIsFormOpen(false)
    },
    onError: (err: any) => {
      alert(`Erro ao criar transação: ${err.message || err}`)
    }
  })

  // Mutação para editar movimentação
  const updateMutation = useMutation({
    mutationFn: ({ id, values }: { id: string; values: FormValues }) => 
      transactionService.updateTransaction(id, values),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["transactions"] })
      setEditingTransaction(null)
      setIsFormOpen(false)
    },
    onError: (err: any) => {
      alert(`Erro ao atualizar transação: ${err.message || err}`)
    }
  })

  // Mutação para excluir movimentação
  const deleteMutation = useMutation({
    mutationFn: (id: string) => transactionService.deleteTransaction(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["transactions"] })
      setDeleteConfirmId(null)
    },
    onError: (err: any) => {
      alert(`Erro ao excluir transação: ${err.message || err}`)
    }
  })

  // Formulário de Repetição Existente
  const repeatTxForm = useForm<any>({
    resolver: zodResolver(
      z.object({
        repeat_months: z.coerce.number().min(2).max(24),
      })
    ),
    defaultValues: {
      repeat_months: 2,
    },
  })

  // Mutação para replicar uma transação existente
  const repeatMutation = useMutation({
    mutationFn: async ({ tx, months }: { tx: Transaction; months: number }) => {
      const supabase = createClient()
      const transactionsToInsert = []
      const baseDate = new Date(tx.transaction_date + 'T00:00:00')

      for (let i = 1; i < months; i++) {
        const nextDate = new Date(baseDate)
        nextDate.setMonth(baseDate.getMonth() + i)
        const nextDateStr = nextDate.toISOString().split('T')[0]

        transactionsToInsert.push({
          description: `${tx.description} (${i + 1}/${months})`,
          amount: Number(tx.amount),
          type: tx.type,
          category: tx.category,
          transaction_date: nextDateStr,
          user_id: tx.user_id,
        })
      }

      // Atualizar a descrição da transação existente para incluir a indicação (1/N)
      await transactionService.updateTransaction(tx.id, {
        description: `${tx.description} (1/${months})`
      })

      const { error } = await supabase.from('transactions').insert(transactionsToInsert)
      if (error) throw error
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["transactions"] })
      setRepeatingTx(null)
    },
  })

  const isRepeatMutating = repeatMutation.isPending

  const replicateMonthMutation = useMutation({
    mutationFn: ({ sourceMonth, type, months }: { sourceMonth: string; type: 'expense' | 'income' | 'all'; months: number }) =>
      transactionService.replicateMonthTransactions(sourceMonth, type, months),
    onSuccess: (count) => {
      queryClient.invalidateQueries({ queryKey: ["transactions"] })
      setIsReplicateOpen(false)
      if (count === 0) {
        alert("Nenhum lançamento correspondente foi encontrado no mês de origem para ser replicado.")
      } else {
        alert(`Sucesso! ${count} lançamentos foram gerados para os próximos meses.`);
      }
    },
    onError: (err: any) => {
      alert(`Erro ao replicar lançamentos: ${err.message || err}`)
    }
  })

  const isReplicatingMonth = replicateMonthMutation.isPending

  function handleRepeatSubmit(values: any) {
    if (repeatingTx) {
      repeatMutation.mutate({ tx: repeatingTx, months: Number(values.repeat_months) })
    }
  }

  function handleReplicateSubmit(values: any) {
    replicateMonthMutation.mutate({
      sourceMonth: values.source_month,
      type: values.type,
      months: Number(values.repeat_months),
    })
  }

  function onSubmit(values: any) {
    if (editingTransaction) {
      updateMutation.mutate({ id: editingTransaction.id, values })
    } else {
      createMutation.mutate({
        values,
        repeatMonths: values.is_recurring ? Number(values.repeat_months) : undefined,
      })
    }
  }

  const isMutating = createMutation.isPending || updateMutation.isPending || deleteMutation.isPending || isReplicatingMonth

  return (
    <div className="space-y-6 pb-8">
      
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-white">Movimentações</h1>
          <p className="text-neutral-400 text-sm mt-0.5">Gerencie e acompanhe todos os lançamentos financeiros.</p>
        </div>
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 w-full sm:w-auto">
          <Button
            onClick={() => setIsReplicateOpen(true)}
            variant="outline"
            className="border-neutral-800 bg-neutral-900/60 hover:bg-neutral-800 text-white font-medium flex items-center justify-center gap-2 rounded-xl h-10 w-full sm:w-auto shrink-0"
          >
            <Repeat className="h-4 w-4 text-purple-400" />
            Repetir Mês
          </Button>
          <Button
            onClick={() => {
              setEditingTransaction(null)
              setIsFormOpen(true)
            }}
            className="bg-purple-600 hover:bg-purple-500 text-white font-medium flex items-center justify-center gap-2 rounded-xl shadow-lg shadow-purple-600/10 h-10 w-full sm:w-auto shrink-0"
          >
            <PlusCircle className="h-4.5 w-4.5" />
            Adicionar Lançamento
          </Button>
        </div>
      </div>

      {/* Card de Filtros */}
      <Card className="border-neutral-800 bg-neutral-900/30 backdrop-blur-md">
        <CardContent className="p-4 flex flex-col md:flex-row gap-4 items-center justify-between">
          <div className="flex items-center gap-2 text-neutral-400 text-sm shrink-0">
            <Filter className="h-4 w-4" />
            <span>Filtrar resultados:</span>
          </div>

          <div className="flex flex-col sm:flex-row gap-4 w-full md:w-auto">
            {/* Filtro de Mês */}
            <div className="relative flex items-center w-full sm:w-44">
              <Calendar className="absolute left-3 h-4 w-4 text-neutral-500 pointer-events-none" />
              <input
                type="month"
                value={filterMonth}
                onChange={(e) => setFilterMonth(e.target.value)}
                className="w-full pl-9 pr-3 py-1.5 text-sm bg-neutral-950/60 border border-neutral-800 rounded-xl text-white outline-none focus:border-purple-500 transition-colors"
              />
            </div>

            {/* Filtro de Categoria */}
            <div className="w-full sm:w-48">
              <Select value={filterCategory} onValueChange={(val) => setFilterCategory(val || "all")}>
                <SelectTrigger className="border-neutral-800 bg-neutral-950/60 text-white rounded-xl h-9.5">
                  <SelectValue placeholder="Categoria" />
                </SelectTrigger>
                <SelectContent className="bg-neutral-900 border-neutral-800 text-white">
                  <SelectItem value="all" className="hover:bg-neutral-800">Todas Categorias</SelectItem>
                  {CATEGORIES.map((cat) => (
                    <SelectItem key={cat} value={cat} className="hover:bg-neutral-800">
                      {cat}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Grid / Tabela de Lançamentos */}
      <div className="border border-neutral-800 rounded-2xl bg-neutral-900/20 backdrop-blur-md overflow-hidden">
        {isLoading ? (
          <div className="flex flex-col items-center justify-center py-20 gap-3 text-neutral-400">
            <Loader2 className="h-8 w-8 animate-spin text-purple-500" />
            <p className="text-sm">Buscando transações...</p>
          </div>
        ) : error ? (
          <div className="flex flex-col items-center justify-center py-20 gap-2 text-red-400">
            <AlertCircle className="h-8 w-8" />
            <p className="text-sm">Erro ao buscar transações do banco.</p>
          </div>
        ) : transactions.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 gap-3 text-neutral-500 text-center px-4">
            <ArrowUpDown className="h-10 w-10 text-neutral-700" />
            <div>
              <p className="text-sm font-semibold text-neutral-400">Nenhuma movimentação encontrada</p>
              <p className="text-xs text-neutral-600 mt-1">Crie um novo lançamento ou ajuste os filtros acima.</p>
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader className="bg-neutral-950/40 border-b border-neutral-800">
                <TableRow className="border-neutral-800 hover:bg-transparent">
                  <TableHead className="text-neutral-400 font-semibold h-11">Descrição</TableHead>
                  <TableHead className="text-neutral-400 font-semibold h-11">Categoria</TableHead>
                  <TableHead className="text-neutral-400 font-semibold h-11">Data</TableHead>
                  <TableHead className="text-neutral-400 font-semibold h-11">Tipo</TableHead>
                  <TableHead className="text-neutral-400 font-semibold h-11 text-right">Valor</TableHead>
                  <TableHead className="text-neutral-400 font-semibold h-11 text-center w-24">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {transactions.map((tx) => (
                  <TableRow key={tx.id} className="border-neutral-800 hover:bg-neutral-900/10">
                    <TableCell className="text-white font-medium py-3.5">{tx.description}</TableCell>
                    <TableCell className="py-3.5">
                      <span className="inline-flex items-center gap-1.5 text-xs bg-neutral-900 border border-neutral-800 text-neutral-300 py-0.5 px-2 rounded-full">
                        <Tag className="h-3 w-3 text-neutral-500" />
                        {tx.category}
                      </span>
                    </TableCell>
                    <TableCell className="text-neutral-400 py-3.5">{formatDate(tx.transaction_date)}</TableCell>
                    <TableCell className="py-3.5">
                      {tx.type === "income" ? (
                        <Badge className="bg-emerald-950/50 text-emerald-400 border border-emerald-500/20 hover:bg-emerald-950/50 shadow-none font-medium">
                          Receita
                        </Badge>
                      ) : (
                        <Badge className="bg-rose-950/50 text-rose-400 border border-rose-500/20 hover:bg-rose-950/50 shadow-none font-medium">
                          Despesa
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell className={`text-right py-3.5 font-bold ${tx.type === "income" ? "text-emerald-400" : "text-rose-400"}`}>
                      {tx.type === "income" ? "+" : "-"} {formatCurrency(Number(tx.amount))}
                    </TableCell>
                    <TableCell className="py-3.5 text-center">
                      <div className="flex items-center justify-center gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => setRepeatingTx(tx)}
                          className="h-8 w-8 text-neutral-400 hover:text-purple-400 hover:bg-purple-950/20 rounded-lg"
                          title="Repetir este lançamento nos próximos meses"
                        >
                          <Repeat className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => {
                            setEditingTransaction(tx)
                            setIsFormOpen(true)
                          }}
                          className="h-8 w-8 text-neutral-400 hover:text-white hover:bg-neutral-800 rounded-lg"
                        >
                          <Edit2 className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => setDeleteConfirmId(tx.id)}
                          className="h-8 w-8 text-neutral-400 hover:text-rose-400 hover:bg-rose-950/20 rounded-lg"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </div>

      {/* --- DIALOG DE FORMULÁRIO (CRIAR E EDITAR) --- */}
      <Dialog 
        open={isFormOpen} 
        onOpenChange={(open) => {
          if (!open) {
            setIsFormOpen(false)
            setEditingTransaction(null)
          }
        }}
      >
        <DialogContent className="bg-neutral-900 border-neutral-800 text-white sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{editingTransaction ? "Editar Lançamento" : "Adicionar Lançamento"}</DialogTitle>
            <DialogDescription className="text-neutral-400">
              Preencha os dados abaixo para registrar sua movimentação financeira.
            </DialogDescription>
          </DialogHeader>

          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4 pt-2">
              
              {/* Descrição */}
              <FormField
                control={form.control}
                name="description"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Descrição</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="Ex: Salário Mensal, Supermercado..."
                        className="bg-neutral-950 border-neutral-800 text-white focus:border-purple-500"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage className="text-red-400 text-xs" />
                  </FormItem>
                )}
              />

              {/* Valor */}
              <FormField
                control={form.control}
                name="amount"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Valor (R$)</FormLabel>
                    <FormControl>
                      <Input
                        type="number"
                        step="0.01"
                        placeholder="0.00"
                        className="bg-neutral-950 border-neutral-800 text-white focus:border-purple-500"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage className="text-red-400 text-xs" />
                  </FormItem>
                )}
              />

              {/* Tipo e Categoria Grid */}
              <div className="grid grid-cols-2 gap-4">
                {/* Tipo */}
                <FormField
                  control={form.control}
                  name="type"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Tipo</FormLabel>
                      <Select value={field.value} onValueChange={field.onChange}>
                        <FormControl>
                          <SelectTrigger className="bg-neutral-950 border-neutral-800 text-white">
                            <SelectValue placeholder="Tipo" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent className="bg-neutral-900 border-neutral-800 text-white">
                          <SelectItem value="expense" className="hover:bg-neutral-800">Despesa</SelectItem>
                          <SelectItem value="income" className="hover:bg-neutral-800">Receita</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage className="text-red-400 text-xs" />
                    </FormItem>
                  )}
                />

                {/* Categoria */}
                <FormField
                  control={form.control}
                  name="category"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Categoria</FormLabel>
                      <Select value={field.value} onValueChange={field.onChange}>
                        <FormControl>
                          <SelectTrigger className="bg-neutral-950 border-neutral-800 text-white">
                            <SelectValue placeholder="Categoria" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent className="bg-neutral-900 border-neutral-800 text-white max-h-60">
                          {CATEGORIES.map((cat) => (
                            <SelectItem key={cat} value={cat} className="hover:bg-neutral-800">
                              {cat}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage className="text-red-400 text-xs" />
                    </FormItem>
                  )}
                />
              </div>

              {/* Data da Transação */}
              <FormField
                control={form.control}
                name="transaction_date"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Data do Lançamento</FormLabel>
                    <FormControl>
                      <Input
                        type="date"
                        className="bg-neutral-950 border-neutral-800 text-white focus:border-purple-500"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage className="text-red-400 text-xs" />
                  </FormItem>
                )}
              />

              {/* Opção de Repetição (apenas para novas transações) */}
              {!editingTransaction && (
                <div className="space-y-3 p-3 bg-neutral-950/40 border border-neutral-800/80 rounded-xl">
                  <FormField
                    control={form.control}
                    name="is_recurring"
                    render={({ field }) => (
                      <FormItem className="flex flex-row items-center space-x-2 space-y-0">
                        <FormControl>
                          <input
                            type="checkbox"
                            checked={field.value}
                            onChange={field.onChange}
                            className="h-4 w-4 rounded border-neutral-800 bg-neutral-955 text-purple-600 focus:ring-purple-500 cursor-pointer"
                          />
                        </FormControl>
                        <FormLabel className="text-xs font-semibold text-neutral-300 cursor-pointer">
                          Repetir este lançamento nos próximos meses
                        </FormLabel>
                      </FormItem>
                    )}
                  />

                  {form.watch("is_recurring") && (
                    <FormField
                      control={form.control}
                      name="repeat_months"
                      render={({ field }) => (
                        <FormItem className="space-y-1.5">
                          <FormLabel className="text-xs text-neutral-400">Repetir por quantos meses?</FormLabel>
                          <Select 
                            value={String(field.value)} 
                            onValueChange={(val) => field.onChange(Number(val))}
                          >
                            <FormControl>
                              <SelectTrigger className="bg-neutral-950 border-neutral-800 text-white">
                                <SelectValue placeholder="Meses" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent className="bg-neutral-900 border-neutral-800 text-white">
                              {[2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 18, 24].map((m) => (
                                <SelectItem key={m} value={String(m)} className="hover:bg-neutral-800">
                                  Repetir por {m} meses
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <FormMessage className="text-red-400 text-xs" />
                        </FormItem>
                      )}
                    />
                  )}
                </div>
              )}

              <DialogFooter className="pt-4 gap-2 sm:gap-0">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => {
                    setIsFormOpen(false)
                    setEditingTransaction(null)
                  }}
                  className="text-neutral-400 hover:text-white"
                  disabled={isMutating}
                >
                  Cancelar
                </Button>
                <Button
                  type="submit"
                  className="bg-purple-600 hover:bg-purple-500 text-white flex items-center gap-2"
                  disabled={isMutating}
                >
                  {isMutating && <Loader2 className="h-4 w-4 animate-spin" />}
                  Salvar Lançamento
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      {/* --- CONFIRMAÇÃO DE EXCLUSÃO --- */}
      <Dialog open={!!deleteConfirmId} onOpenChange={(open) => !open && setDeleteConfirmId(null)}>
        <DialogContent className="bg-neutral-900 border-neutral-800 text-white sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Confirmar Exclusão</DialogTitle>
            <DialogDescription className="text-neutral-400">
              Tem certeza que deseja remover esta movimentação? Esta ação não pode ser desfeita.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="pt-2 flex gap-2 justify-end">
            <Button
              variant="ghost"
              onClick={() => setDeleteConfirmId(null)}
              className="text-neutral-400 hover:text-white"
              disabled={isMutating}
            >
              Cancelar
            </Button>
            <Button
              onClick={() => {
                if (deleteConfirmId) deleteMutation.mutate(deleteConfirmId)
              }}
              className="bg-red-600 hover:bg-red-500 text-white flex items-center gap-2"
              disabled={isMutating}
            >
              {deleteMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
              Excluir
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* --- MODAL DE REPETIR TRANSAÇÃO EXISTENTE --- */}
      <Dialog open={!!repeatingTx} onOpenChange={(open) => !open && setRepeatingTx(null)}>
        <DialogContent className="bg-neutral-900 border-neutral-800 text-white sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Repetir Lançamento Existente</DialogTitle>
            <DialogDescription className="text-neutral-400">
              Copiar o lançamento <strong>{repeatingTx?.description}</strong> para os meses subsequentes.
            </DialogDescription>
          </DialogHeader>

          <Form {...repeatTxForm}>
            <form onSubmit={repeatTxForm.handleSubmit(handleRepeatSubmit)} className="space-y-4 pt-2">
              
              <FormField
                control={repeatTxForm.control}
                name="repeat_months"
                render={({ field }) => (
                  <FormItem className="space-y-1.5">
                    <FormLabel className="text-xs text-neutral-400">Repetir por quantos meses?</FormLabel>
                    <Select 
                      value={String(field.value)} 
                      onValueChange={(val) => field.onChange(Number(val))}
                    >
                      <FormControl>
                        <SelectTrigger className="bg-neutral-950 border-neutral-800 text-white">
                          <SelectValue placeholder="Meses" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent className="bg-neutral-900 border-neutral-800 text-white">
                        {[2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 18, 24].map((m) => (
                          <SelectItem key={m} value={String(m)} className="hover:bg-neutral-800">
                            Repetir por {m} meses
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormDescription className="text-neutral-500 text-[10px]">
                      Isso criará lançamentos idênticos para os meses seguintes, incrementando a data.
                    </FormDescription>
                    <FormMessage className="text-red-400 text-xs" />
                  </FormItem>
                )}
              />

              <DialogFooter className="pt-4 gap-2 sm:gap-0">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setRepeatingTx(null)}
                  className="text-neutral-400 hover:text-white"
                  disabled={isRepeatMutating}
                >
                  Cancelar
                </Button>
                <Button
                  type="submit"
                  className="bg-purple-600 hover:bg-purple-500 text-white flex items-center gap-2"
                  disabled={isRepeatMutating}
                >
                  {isRepeatMutating && <Loader2 className="h-4 w-4 animate-spin" />}
                  Gerar Repetições
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      {/* --- MODAL DE REPETIR MÊS INTEIRO (REPLICAR EM LOTE) --- */}
      <Dialog open={isReplicateOpen} onOpenChange={(open) => !open && setIsReplicateOpen(false)}>
        <DialogContent className="bg-neutral-900 border-neutral-800 text-white sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Repetir Lançamentos de um Mês</DialogTitle>
            <DialogDescription className="text-neutral-400">
              Isso copiará em lote as movimentações do mês de origem para os meses futuros, facilitando o preenchimento de despesas/receitas recorrentes.
            </DialogDescription>
          </DialogHeader>

          <Form {...replicateForm}>
            <form onSubmit={replicateForm.handleSubmit(handleReplicateSubmit)} className="space-y-4 pt-2">
              
              {/* Mês de Origem */}
              <FormField
                control={replicateForm.control}
                name="source_month"
                render={({ field }) => (
                  <FormItem className="space-y-1.5">
                    <FormLabel>Mês de Origem</FormLabel>
                    <FormControl>
                      <Input
                        type="month"
                        className="bg-neutral-950 border-neutral-800 text-white focus:border-purple-500"
                        {...field}
                      />
                    </FormControl>
                    <FormDescription className="text-neutral-500 text-[10px]">
                      Mês onde estão os lançamentos que você deseja copiar.
                    </FormDescription>
                    <FormMessage className="text-red-400 text-xs" />
                  </FormItem>
                )}
              />

              {/* Tipo de Lançamento */}
              <FormField
                control={replicateForm.control}
                name="type"
                render={({ field }) => (
                  <FormItem className="space-y-1.5">
                    <FormLabel>Quais lançamentos copiar?</FormLabel>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <FormControl>
                        <SelectTrigger className="bg-neutral-950 border-neutral-800 text-white">
                          <SelectValue placeholder="Tipo" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent className="bg-neutral-900 border-neutral-800 text-white">
                        <SelectItem value="expense" className="hover:bg-neutral-800">Apenas Despesas</SelectItem>
                        <SelectItem value="income" className="hover:bg-neutral-800">Apenas Receitas</SelectItem>
                        <SelectItem value="all" className="hover:bg-neutral-800">Ambos (Despesas e Receitas)</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage className="text-red-400 text-xs" />
                  </FormItem>
                )}
              />

              {/* Meses a Repetir */}
              <FormField
                control={replicateForm.control}
                name="repeat_months"
                render={({ field }) => (
                  <FormItem className="space-y-1.5">
                    <FormLabel>Repetir por quantos meses?</FormLabel>
                    <Select 
                      value={String(field.value)} 
                      onValueChange={(val) => field.onChange(Number(val))}
                    >
                      <FormControl>
                        <SelectTrigger className="bg-neutral-950 border-neutral-800 text-white">
                          <SelectValue placeholder="Meses" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent className="bg-neutral-900 border-neutral-800 text-white">
                        {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 18, 24].map((m) => (
                          <SelectItem key={m} value={String(m)} className="hover:bg-neutral-800">
                            Repetir por {m} {m === 1 ? 'mês' : 'meses'}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormDescription className="text-neutral-500 text-[10px]">
                      Serão criados lançamentos idênticos para cada um dos meses subsequentes.
                    </FormDescription>
                    <FormMessage className="text-red-400 text-xs" />
                  </FormItem>
                )}
              />

              <DialogFooter className="pt-4 gap-2 sm:gap-0">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setIsReplicateOpen(false)}
                  className="text-neutral-400 hover:text-white"
                  disabled={isReplicatingMonth}
                >
                  Cancelar
                </Button>
                <Button
                  type="submit"
                  className="bg-purple-600 hover:bg-purple-500 text-white flex items-center gap-2"
                  disabled={isReplicatingMonth}
                >
                  {isReplicatingMonth && <Loader2 className="h-4 w-4 animate-spin" />}
                  Gerar Repetições
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

    </div>
  )
}
