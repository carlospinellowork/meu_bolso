export type TransactionType = 'income' | 'expense';

export interface Transaction {
  id: string;
  user_id: string;
  description: string;
  amount: number;
  type: TransactionType;
  category: string;
  transaction_date: string; // Formato YYYY-MM-DD
  created_at: string;
}

export interface Goal {
  id: string;
  user_id: string;
  title: string;
  target_amount: number;
  current_amount: number;
  created_at: string;
}

export const CATEGORIES = [
  'Salário',
  'Mercado',
  'Combustível',
  'Financiamento',
  'Cartão',
  'Internet',
  'Energia',
  'Água',
  'Lazer',
  'Saúde',
  'Investimento',
  'Reserva',
  'Carro',
  'Outros'
] as const;

export type Category = typeof CATEGORIES[number];

export interface Allocation {
  id: string;
  user_id: string;
  description: string;
  amount: number;
  month: string; // Formato YYYY-MM
  created_at: string;
}

export interface Budget {
  id: string;
  user_id: string;
  category: string;
  limit_amount: number;
  month: string; // Formato YYYY-MM
  created_at: string;
}

