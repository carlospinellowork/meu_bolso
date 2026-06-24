import { createClient } from '@/lib/supabase/client'
import { Goal } from '@/types'

const INITIAL_GOALS = [
  { title: 'Fundo Punto Dualogic', target_amount: 15000.00, current_amount: 0.00 },
  { title: 'Reserva de Emergência', target_amount: 10000.00, current_amount: 0.00 },
]

export const goalService = {
  async getGoals() {
    const supabase = createClient()
    const { data, error } = await supabase
      .from('goals')
      .select('*')
      .order('created_at', { ascending: true })

    if (error) throw error

    // Seeder automático das duas metas iniciais caso a tabela esteja vazia para este usuário
    if (!data || data.length === 0) {
      const { data: { user } } = await supabase.auth.getUser()
      if (user) {
        const seededGoals = INITIAL_GOALS.map((goal) => ({
          ...goal,
          user_id: user.id,
        }))
        const { data: insertedData, error: insertError } = await supabase
          .from('goals')
          .insert(seededGoals)
          .select()
          .order('created_at', { ascending: true })

        if (insertError) throw insertError
        return (insertedData || []) as Goal[]
      }
    }

    return (data || []) as Goal[]
  },

  async createGoal(goal: Omit<Goal, 'id' | 'user_id' | 'created_at'>) {
    const supabase = createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) throw new Error('Não autenticado')

    const { data, error } = await supabase
      .from('goals')
      .insert({
        ...goal,
        user_id: user.id,
      })
      .select()
      .single()

    if (error) throw error
    return data as Goal
  },

  async updateGoalProgress(id: string, current_amount: number) {
    const supabase = createClient()
    const { data, error } = await supabase
      .from('goals')
      .update({ current_amount })
      .eq('id', id)
      .select()
      .single()

    if (error) throw error
    return data as Goal
  },

  async deleteGoal(id: string) {
    const supabase = createClient()
    const { error } = await supabase
      .from('goals')
      .delete()
      .eq('id', id)

    if (error) throw error
  },

  async clearAllGoals() {
    const supabase = createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) throw new Error('Não autenticado')
    const { error } = await supabase.from('goals').delete().eq('user_id', user.id)
    if (error) throw error
  },

  async importGoals(goals: any[]) {
    const supabase = createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) throw new Error('Não autenticado')

    const sanitized = goals.map(g => ({
      title: g.title,
      target_amount: Number(g.target_amount),
      current_amount: Number(g.current_amount),
      user_id: user.id
    }))

    const { error } = await supabase.from('goals').insert(sanitized)
    if (error) throw error
  },
}
