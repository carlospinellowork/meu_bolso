import { createClient } from '@/lib/supabase/client'
import { Allocation } from '@/types'

export const allocationService = {
  async getAllocations(month: string) {
    const supabase = createClient()
    const { data, error } = await supabase
      .from('allocations')
      .select('*')
      .eq('month', month)
      .order('created_at', { ascending: true })

    if (error) throw error
    return (data || []) as Allocation[]
  },

  async createAllocation(allocation: Omit<Allocation, 'id' | 'user_id' | 'created_at'>) {
    const supabase = createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) throw new Error('Não autenticado')

    const { data, error } = await supabase
      .from('allocations')
      .insert({
        ...allocation,
        user_id: user.id,
      })
      .select()
      .single()

    if (error) throw error
    return data as Allocation
  },

  async updateAllocation(id: string, allocation: Partial<Omit<Allocation, 'id' | 'user_id' | 'created_at'>>) {
    const supabase = createClient()
    const { data, error } = await supabase
      .from('allocations')
      .update(allocation)
      .eq('id', id)
      .select()
      .single()

    if (error) throw error
    return data as Allocation
  },

  async deleteAllocation(id: string) {
    const supabase = createClient()
    const { error } = await supabase
      .from('allocations')
      .delete()
      .eq('id', id)

    if (error) throw error
  },

  async clearAllAllocations() {
    const supabase = createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) throw new Error('Não autenticado')
    const { error } = await supabase.from('allocations').delete().eq('user_id', user.id)
    if (error) throw error
  },

  async importAllocations(allocations: any[]) {
    const supabase = createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) throw new Error('Não autenticado')

    const sanitized = allocations.map(a => ({
      description: a.description,
      amount: Number(a.amount),
      month: a.month,
      user_id: user.id,
    }))

    const { error } = await supabase.from('allocations').insert(sanitized)
    if (error) throw error
  },
}
