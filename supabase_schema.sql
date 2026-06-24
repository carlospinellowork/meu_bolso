-- ==========================================
-- SCHEMA DO BANCO DE DADOS (SUPABASE)
-- Sistema de Controle Financeiro Pessoal
-- ==========================================

-- 1. TABELA DE MOVIMENTAÇÕES (TRANSACTIONS)
CREATE TABLE IF NOT EXISTS public.transactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    description TEXT NOT NULL,
    amount NUMERIC(12, 2) NOT NULL,
    type TEXT NOT NULL CHECK (type IN ('income', 'expense')),
    category TEXT NOT NULL,
    transaction_date DATE NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- Habilitar RLS (Row Level Security)
ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;

-- Políticas de RLS para a tabela transactions
CREATE POLICY "Usuários podem visualizar apenas suas próprias movimentações"
    ON public.transactions
    FOR SELECT
    USING (auth.uid() = user_id);

CREATE POLICY "Usuários podem inserir suas próprias movimentações"
    ON public.transactions
    FOR INSERT
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Usuários podem atualizar suas próprias movimentações"
    ON public.transactions
    FOR UPDATE
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Usuários podem excluir suas próprias movimentações"
    ON public.transactions
    FOR DELETE
    USING (auth.uid() = user_id);


-- 2. TABELA DE METAS FINANCEIRAS (GOALS)
CREATE TABLE IF NOT EXISTS public.goals (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    target_amount NUMERIC(12, 2) NOT NULL,
    current_amount NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- Habilitar RLS (Row Level Security)
ALTER TABLE public.goals ENABLE ROW LEVEL SECURITY;

-- Políticas de RLS para a tabela goals
CREATE POLICY "Usuários podem visualizar apenas suas próprias metas"
    ON public.goals
    FOR SELECT
    USING (auth.uid() = user_id);

CREATE POLICY "Usuários podem inserir suas próprias metas"
    ON public.goals
    FOR INSERT
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Usuários podem atualizar suas próprias metas"
    ON public.goals
    FOR UPDATE
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Usuários podem excluir suas próprias metas"
    ON public.goals
    FOR DELETE
    USING (auth.uid() = user_id);


-- 3. ÍNDICES DE PERFORMANCE
CREATE INDEX IF NOT EXISTS idx_transactions_user_date ON public.transactions(user_id, transaction_date);
CREATE INDEX IF NOT EXISTS idx_transactions_category ON public.transactions(user_id, category);
CREATE INDEX IF NOT EXISTS idx_goals_user ON public.goals(user_id);


-- 4. TABELA DE ALOCAÇÕES DO SALDO (ALLOCATIONS)
-- Para o usuário planejar como vai gastar o saldo projetado
CREATE TABLE IF NOT EXISTS public.allocations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    description TEXT NOT NULL,
    amount NUMERIC(12, 2) NOT NULL,
    month TEXT NOT NULL, -- Formato YYYY-MM
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- Habilitar RLS (Row Level Security)
ALTER TABLE public.allocations ENABLE ROW LEVEL SECURITY;

-- Políticas de RLS para a tabela allocations
CREATE POLICY "Usuários podem visualizar apenas suas próprias alocações"
    ON public.allocations
    FOR SELECT
    USING (auth.uid() = user_id);

CREATE POLICY "Usuários podem inserir suas próprias alocações"
    ON public.allocations
    FOR INSERT
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Usuários podem atualizar suas próprias alocações"
    ON public.allocations
    FOR UPDATE
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Usuários podem excluir suas próprias alocações"
    ON public.allocations
    FOR DELETE
    USING (auth.uid() = user_id);

CREATE INDEX IF NOT EXISTS idx_allocations_user_month ON public.allocations(user_id, month);


-- 5. TABELA DE ORÇAMENTOS POR CATEGORIA (BUDGETS)
CREATE TABLE IF NOT EXISTS public.budgets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    category TEXT NOT NULL,
    limit_amount NUMERIC(12, 2) NOT NULL,
    month TEXT NOT NULL, -- Formato YYYY-MM
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    UNIQUE(user_id, category, month)
);

-- Habilitar RLS (Row Level Security)
ALTER TABLE public.budgets ENABLE ROW LEVEL SECURITY;

-- Políticas de RLS para a tabela budgets
CREATE POLICY "Usuários podem visualizar apenas seus próprios orçamentos"
    ON public.budgets
    FOR SELECT
    USING (auth.uid() = user_id);

CREATE POLICY "Usuários podem inserir seus próprios orçamentos"
    ON public.budgets
    FOR INSERT
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Usuários podem atualizar seus próprios orçamentos"
    ON public.budgets
    FOR UPDATE
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Usuários podem excluir seus próprios orçamentos"
    ON public.budgets
    FOR DELETE
    USING (auth.uid() = user_id);

CREATE INDEX IF NOT EXISTS idx_budgets_user_month ON public.budgets(user_id, month);

