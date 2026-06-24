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
    transaction: Omit<Transaction, 'id' | 'user_id' | 'created_at'> & { is_recurring?: boolean; repeat_months?: number },
    repeatMonths?: number
  ) {
    const supabase = createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) throw new Error('Não autenticado')

    // Desestruturar para remover chaves que não existem no banco de dados do Supabase
    const { is_recurring, repeat_months, ...cleanTransaction } = transaction

    const transactionsToInsert = []
    const baseDate = new Date(cleanTransaction.transaction_date + 'T00:00:00')

    const numMonths = repeatMonths && repeatMonths > 1 ? repeatMonths : 1

    for (let i = 0; i < numMonths; i++) {
      const nextDate = new Date(baseDate)
      nextDate.setMonth(baseDate.getMonth() + i)
      const nextDateStr = nextDate.toISOString().split('T')[0]

      transactionsToInsert.push({
        ...cleanTransaction,
        user_id: user.id,
        transaction_date: nextDateStr,
        description: numMonths > 1 ? `${cleanTransaction.description} (${i + 1}/${numMonths})` : cleanTransaction.description,
      })
    }

    const { data, error } = await supabase
      .from('transactions')
      .insert(transactionsToInsert)
      .select()

    if (error) throw error
    return data[0] as Transaction
  },

  async updateTransaction(
    id: string,
    transaction: Partial<Omit<Transaction, 'id' | 'user_id' | 'created_at'> & { is_recurring?: boolean; repeat_months?: number }>
  ) {
    const supabase = createClient()
    const { is_recurring, repeat_months, ...cleanTransaction } = transaction

    const { data, error } = await supabase
      .from('transactions')
      .update(cleanTransaction)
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

  async replicateMonthTransactions(
    sourceMonth: string,
    type: 'expense' | 'income' | 'all',
    numMonths: number
  ) {
    const supabase = createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) throw new Error('Não autenticado')

    // 1. Calcular datas de início e fim do mês de origem
    const startDate = `${sourceMonth}-01`
    const year = parseInt(sourceMonth.split('-')[0])
    const monthNum = parseInt(sourceMonth.split('-')[1])
    const endDate = new Date(year, monthNum, 0).toISOString().split('T')[0]

    let query = supabase
      .from('transactions')
      .select('*')
      .eq('user_id', user.id)
      .gte('transaction_date', startDate)
      .lte('transaction_date', endDate)

    if (type !== 'all') {
      query = query.eq('type', type)
    }

    const { data: sourceTx, error: fetchError } = await query
    if (fetchError) throw fetchError
    if (!sourceTx || sourceTx.length === 0) return 0

    // 2. Gerar transações para os meses futuros
    const clonedList: any[] = []
    for (const tx of sourceTx) {
      const baseDate = new Date(tx.transaction_date + 'T00:00:00')
      for (let i = 1; i <= numMonths; i++) {
        const nextDate = new Date(baseDate)
        nextDate.setMonth(baseDate.getMonth() + i)
        const nextDateStr = nextDate.toISOString().split('T')[0]

        clonedList.push({
          description: tx.description,
          amount: Number(tx.amount),
          type: tx.type,
          category: tx.category,
          transaction_date: nextDateStr,
          user_id: user.id
        })
      }
    }

    // 3. Inserir em lote no banco
    const { error: insertError } = await supabase.from('transactions').insert(clonedList)
    if (insertError) throw insertError

    return clonedList.length
  },
}
