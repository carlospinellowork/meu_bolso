import { createClient } from '@/lib/supabase/client'
import { Transaction } from '@/types'

export const transactionService = {
  async getTransactions(month?: string, category?: string) {
    const supabase = createClient()
    let query = supabase
      .from('transactions')
      .select('*')
      .order('transaction_date', { ascending: false })

    if (month) {
      // Formato do mês: 'YYYY-MM'
      const startDate = `${month}-01`
      const year = parseInt(month.split('-')[0])
      const monthNum = parseInt(month.split('-')[1])
      const endDate = new Date(year, monthNum, 0).toISOString().split('T')[0]

      query = query
        .gte('transaction_date', startDate)
        .lte('transaction_date', endDate)
    }

    if (category && category !== 'all') {
      query = query.eq('category', category)
    }

    const { data, error } = await query
    if (error) throw error
    return (data || []) as Transaction[]
  },

  async createTransaction(transaction: Omit<Transaction, 'id' | 'user_id' | 'created_at'>) {
    const supabase = createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) throw new Error('Não autenticado')

    const { data, error } = await supabase
      .from('transactions')
      .insert({
        ...transaction,
        user_id: user.id,
      })
      .select()
      .single()

    if (error) throw error
    return data as Transaction
  },

  async updateTransaction(id: string, transaction: Partial<Omit<Transaction, 'id' | 'user_id' | 'created_at'>>) {
    const supabase = createClient()
    const { data, error } = await supabase
      .from('transactions')
      .update(transaction)
      .eq('id', id)
      .select()
      .single()

    if (error) throw error
    return data as Transaction
  },

  async deleteTransaction(id: string) {
    const supabase = createClient()
    const { error } = await supabase
      .from('transactions')
      .delete()
      .eq('id', id)

    if (error) throw error
  },
}
