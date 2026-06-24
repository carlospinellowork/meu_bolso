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

  async createTransaction(
    transaction: Omit<Transaction, 'id' | 'user_id' | 'created_at'>,
    repeatMonths?: number
  ) {
    const supabase = createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) throw new Error('Não autenticado')

    const transactionsToInsert = []
    const baseDate = new Date(transaction.transaction_date + 'T00:00:00')

    const numMonths = repeatMonths && repeatMonths > 1 ? repeatMonths : 1

    for (let i = 0; i < numMonths; i++) {
      const nextDate = new Date(baseDate)
      nextDate.setMonth(baseDate.getMonth() + i)
      const nextDateStr = nextDate.toISOString().split('T')[0]

      transactionsToInsert.push({
        ...transaction,
        user_id: user.id,
        transaction_date: nextDateStr,
        description: numMonths > 1 ? `${transaction.description} (${i + 1}/${numMonths})` : transaction.description,
      })
    }

    const { data, error } = await supabase
      .from('transactions')
      .insert(transactionsToInsert)
      .select()

    if (error) throw error
    return data[0] as Transaction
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

  async clearAllTransactions() {
    const supabase = createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) throw new Error('Não autenticado')
    const { error } = await supabase.from('transactions').delete().eq('user_id', user.id)
    if (error) throw error
  },

  async importTransactions(transactions: any[]) {
    const supabase = createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) throw new Error('Não autenticado')

    const sanitized = transactions.map(t => ({
      description: t.description,
      amount: Number(t.amount),
      type: t.type,
      category: t.category,
      transaction_date: t.transaction_date,
      user_id: user.id
    }))

    const { error } = await supabase.from('transactions').insert(sanitized)
    if (error) throw error
  },
}
