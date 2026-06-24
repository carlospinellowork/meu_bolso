"use client"

import * as React from "react"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import * as z from "zod"
import { 
  PlusCircle, 
  Target, 
  Trash2, 
  Loader2, 
  AlertCircle, 
  DollarSign, 
  TrendingUp, 
  Award 
} from "lucide-react"

import { Button } from "@/components/ui/button"
import { Progress } from "@/components/ui/progress"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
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
import { goalService } from "@/services/goals"
import { Goal } from "@/types"
import { formatCurrency } from "@/lib/utils"

const goalFormSchema = z.object({
  title: z.string().min(1, "O título da meta é obrigatório"),
  target_amount: z.coerce.number().positive("O valor alvo deve ser maior que zero"),
  current_amount: z.coerce.number().nonnegative("O valor atual não pode ser negativo"),
})

const progressFormSchema = z.object({
  current_amount: z.coerce.number().nonnegative("O valor deve ser zero ou maior"),
})

type GoalFormValues = z.infer<typeof goalFormSchema>
type ProgressFormValues = z.infer<typeof progressFormSchema>

export default function MetasPage() {
  const queryClient = useQueryClient()

  // Modais
  const [isCreateOpen, setIsCreateOpen] = React.useState(false)
  const [updatingGoal, setUpdatingGoal] = React.useState<Goal | null>(null)
  const [deletingGoalId, setDeletingGoalId] = React.useState<string | null>(null)

  // Consultar metas
  const { data: goals = [], isLoading, error } = useQuery({
    queryKey: ["goals"],
    queryFn: () => goalService.getGoals(),
  })

  // Formulário de Criação
  const createForm = useForm<any>({
    resolver: zodResolver(goalFormSchema),
    defaultValues: {
      title: "",
      target_amount: 0,
      current_amount: 0,
    },
  })

  // Formulário de Progresso
  const progressForm = useForm<any>({
    resolver: zodResolver(progressFormSchema),
    defaultValues: {
      current_amount: 0,
    },
  })

  // Sincroniza formulário ao abrir modal de progresso
  React.useEffect(() => {
    if (updatingGoal) {
      progressForm.setValue("current_amount", Number(updatingGoal.current_amount))
    }
  }, [updatingGoal, progressForm])

  // Mutações
  const createMutation = useMutation({
    mutationFn: (values: GoalFormValues) => goalService.createGoal(values),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["goals"] })
      setIsCreateOpen(false)
      createForm.reset()
    },
  })

  const updateProgressMutation = useMutation({
    mutationFn: ({ id, amount }: { id: string; amount: number }) => 
      goalService.updateGoalProgress(id, amount),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["goals"] })
      setUpdatingGoal(null)
      progressForm.reset()
    },
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) => goalService.deleteGoal(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["goals"] })
      setDeletingGoalId(null)
    },
  })

  const isMutating = 
    createMutation.isPending || 
    updateProgressMutation.isPending || 
    deleteMutation.isPending

  function handleCreateSubmit(values: GoalFormValues) {
    createMutation.mutate(values)
  }

  function handleProgressSubmit(values: ProgressFormValues) {
    if (updatingGoal) {
      updateProgressMutation.mutate({ 
        id: updatingGoal.id, 
        amount: values.current_amount 
      })
    }
  }

  return (
    <div className="space-y-6 pb-8">
      
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-white">Metas Financeiras</h1>
          <p className="text-neutral-400 text-sm mt-0.5">Defina seus sonhos e acompanhe a evolução de suas economias.</p>
        </div>
        <Button
          onClick={() => setIsCreateOpen(true)}
          className="bg-purple-600 hover:bg-purple-500 text-white font-medium flex items-center justify-center gap-2 rounded-xl shadow-lg shadow-purple-600/10 w-full sm:w-auto h-10 shrink-0"
        >
          <PlusCircle className="h-4.5 w-4.5" />
          Nova Meta
        </Button>
      </div>

      {/* Grid de Metas */}
      {isLoading ? (
        <div className="flex flex-col items-center justify-center py-20 gap-3 text-neutral-400">
          <Loader2 className="h-8 w-8 animate-spin text-purple-500" />
          <p className="text-sm">Carregando metas...</p>
        </div>
      ) : error ? (
        <div className="flex items-center gap-2.5 p-4 bg-red-950/20 border border-red-500/20 rounded-xl text-red-200 text-sm max-w-xl mx-auto">
          <AlertCircle className="h-5 w-5 text-red-400 shrink-0" />
          <span>Erro ao carregar as metas financeiras. Verifique o Supabase.</span>
        </div>
      ) : goals.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 gap-3 text-neutral-500 text-center px-4">
          <Target className="h-10 w-10 text-neutral-700" />
          <div>
            <p className="text-sm font-semibold text-neutral-400">Nenhuma meta cadastrada</p>
            <p className="text-xs text-neutral-600 mt-1">Crie sua primeira meta clicando em "Nova Meta" acima.</p>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {goals.map((goal) => {
            const percentage = Math.min(
              100,
              Math.round((Number(goal.current_amount) / Number(goal.target_amount)) * 100)
            )
            const isCompleted = percentage >= 100

            return (
              <Card key={goal.id} className="border-neutral-800 bg-neutral-900/30 backdrop-blur-md flex flex-col relative overflow-hidden">
                {isCompleted && (
                  <div className="absolute top-0 right-0 p-3 bg-purple-500/10 border-b border-l border-purple-500/20 text-purple-400 rounded-bl-xl flex items-center gap-1 text-[10px] font-bold">
                    <Award className="h-3.5 w-3.5" />
                    Concluído!
                  </div>
                )}
                
                <CardHeader className="pb-3">
                  <div className="flex justify-between items-start pr-12">
                    <div>
                      <CardTitle className="text-lg font-bold text-white truncate max-w-[200px]" title={goal.title}>
                        {goal.title}
                      </CardTitle>
                      <CardDescription className="text-xs text-neutral-400 mt-0.5">
                        Criada em {new Date(goal.created_at).toLocaleDateString("pt-BR")}
                      </CardDescription>
                    </div>
                  </div>
                </CardHeader>

                <CardContent className="flex-1 space-y-4">
                  {/* Informações de Valores */}
                  <div className="flex justify-between items-end">
                    <div className="space-y-0.5">
                      <span className="text-[10px] text-neutral-500 block uppercase font-medium">Acumulado</span>
                      <span className="text-xl font-bold text-white">{formatCurrency(Number(goal.current_amount))}</span>
                    </div>
                    <div className="text-right space-y-0.5">
                      <span className="text-[10px] text-neutral-500 block uppercase font-medium">Objetivo</span>
                      <span className="text-sm font-semibold text-neutral-300">{formatCurrency(Number(goal.target_amount))}</span>
                    </div>
                  </div>

                  {/* Barra de Progresso */}
                  <div className="space-y-1.5">
                    <div className="flex justify-between text-xs">
                      <span className="text-neutral-400">Progresso</span>
                      <span className={isCompleted ? "text-purple-400 font-bold" : "text-neutral-300"}>
                        {percentage}%
                      </span>
                    </div>
                    <Progress 
                      value={percentage} 
                      className="h-2 bg-neutral-950 border border-neutral-900"
                    />
                  </div>
                </CardContent>

                <CardFooter className="border-t border-neutral-800/40 pt-4 flex gap-2">
                  <Button
                    onClick={() => setUpdatingGoal(goal)}
                    className="flex-1 bg-neutral-900 border border-neutral-800 hover:bg-neutral-800 text-neutral-200 text-xs font-semibold py-2 px-3 rounded-lg flex items-center justify-center gap-1.5"
                  >
                    <DollarSign className="h-3.5 w-3.5 text-purple-400" />
                    Atualizar Progresso
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => setDeletingGoalId(goal.id)}
                    className="h-9 w-9 text-neutral-500 hover:text-rose-400 hover:bg-rose-950/20 rounded-lg shrink-0"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </CardFooter>
              </Card>
            )
          })}
        </div>
      )}

      {/* --- MODAL DE CRIAR META --- */}
      <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
        <DialogContent className="bg-neutral-900 border-neutral-800 text-white sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Nova Meta Financeira</DialogTitle>
            <DialogDescription className="text-neutral-400">
              Defina o valor e prazo ideal para realizar seus planos.
            </DialogDescription>
          </DialogHeader>

          <Form {...createForm}>
            <form onSubmit={createForm.handleSubmit(handleCreateSubmit)} className="space-y-4 pt-2">
              
              {/* Título da Meta */}
              <FormField
                control={createForm.control}
                name="title"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Nome da Meta</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="Ex: Fundo Punto Dualogic, Reserva de Emergência..."
                        className="bg-neutral-950 border-neutral-800 text-white focus:border-purple-500"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage className="text-red-400 text-xs" />
                  </FormItem>
                )}
              />

              {/* Valor Alvo */}
              <FormField
                control={createForm.control}
                name="target_amount"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Valor Objetivo (R$)</FormLabel>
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

              {/* Valor Atual */}
              <FormField
                control={createForm.control}
                name="current_amount"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Valor Guardado Inicial (R$)</FormLabel>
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

              <DialogFooter className="pt-4 gap-2 sm:gap-0">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setIsCreateOpen(false)}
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
                  {createMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                  Criar Meta
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      {/* --- MODAL DE ATUALIZAR PROGRESSO --- */}
      <Dialog open={!!updatingGoal} onOpenChange={(open) => !open && setUpdatingGoal(null)}>
        <DialogContent className="bg-neutral-900 border-neutral-800 text-white sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Atualizar Progresso</DialogTitle>
            <DialogDescription className="text-neutral-400">
              Ajuste o valor guardado para a meta: <strong className="text-white">{updatingGoal?.title}</strong>.
            </DialogDescription>
          </DialogHeader>

          <Form {...progressForm}>
            <form onSubmit={progressForm.handleSubmit(handleProgressSubmit)} className="space-y-4 pt-2">
              
              {/* Novo Valor Acumulado */}
              <FormField
                control={progressForm.control}
                name="current_amount"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Novo Valor Acumulado Total (R$)</FormLabel>
                    <FormControl>
                      <Input
                        type="number"
                        step="0.01"
                        placeholder="0.00"
                        className="bg-neutral-950 border-neutral-800 text-white focus:border-purple-500"
                        {...field}
                      />
                    </FormControl>
                    <FormDescription className="text-neutral-500 text-[10px]">
                      Insira o saldo total acumulado nesta meta atualmente (não o valor adicionado).
                    </FormDescription>
                    <FormMessage className="text-red-400 text-xs" />
                  </FormItem>
                )}
              />

              <DialogFooter className="pt-4 gap-2 sm:gap-0">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setUpdatingGoal(null)}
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
                  {updateProgressMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                  Atualizar
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      {/* --- CONFIRMAÇÃO DE EXCLUSÃO --- */}
      <Dialog open={!!deletingGoalId} onOpenChange={(open) => !open && setDeletingGoalId(null)}>
        <DialogContent className="bg-neutral-900 border-neutral-800 text-white sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Confirmar Exclusão</DialogTitle>
            <DialogDescription className="text-neutral-400">
              Tem certeza que deseja remover esta meta? Todo o progresso será excluído. Esta ação não pode ser desfeita.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="pt-2 flex gap-2 justify-end">
            <Button
              variant="ghost"
              onClick={() => setDeletingGoalId(null)}
              className="text-neutral-400 hover:text-white"
              disabled={isMutating}
            >
              Cancelar
            </Button>
            <Button
              onClick={() => {
                if (deletingGoalId) deleteMutation.mutate(deletingGoalId)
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

    </div>
  )
}
