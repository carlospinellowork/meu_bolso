import { createClient } from '@/lib/supabase/client'
import type { Budget } from '@/types'

export const budgetService = {
  async getBudgets(month: string) {
    const supabase = createClient()
    const { data, error } = await supabase
      .from('budgets')
      .select('*')
      .eq('month', month)
      .order('category', { ascending: true })

    if (error) throw error
    return (data || []) as Budget[]
  },

  async upsertBudget(category: string, limitAmount: number, month: string) {
    const supabase = createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) throw new Error('Não autenticado')

    // Upsert usando a UNIQUE constraint (user_id, category, month)
    const { data, error } = await supabase
      .from('budgets')
      .upsert({
        user_id: user.id,
        category,
        limit_amount: limitAmount,
        month,
      }, {
        onConflict: 'user_id,category,month'
      })
      .select()
      .single()

    if (error) throw error
    return data as Budget
  },

  async deleteBudget(id: string) {
    const supabase = createClient()
    const { error } = await supabase
      .from('budgets')
      .delete()
      .eq('id', id)

    if (error) throw error
  },

  async clearAllBudgets() {
    const supabase = createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) throw new Error('Não autenticado')
    const { error } = await supabase.from('budgets').delete().eq('user_id', user.id)
    if (error) throw error
  },

  async importBudgets(budgets: any[]) {
    const supabase = createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) throw new Error('Não autenticado')

    const sanitized = budgets.map(b => ({
      category: b.category,
      limit_amount: Number(b.limit_amount),
      month: b.month,
      user_id: user.id,
    }))

    const { error } = await supabase.from('budgets').insert(sanitized)
    if (error) throw error
  },
}
