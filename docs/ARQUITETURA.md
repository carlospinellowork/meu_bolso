# Meu Bolso — arquitetura e convenções

App pessoal **local-first**: todos os dados ficam no IndexedDB do aparelho. Não há backend,
login nem sincronização. A troca entre computador e celular é feita por backup manual
(`/ajustes/backup/`).

## Stack

- Next.js 16 com `output: "export"` (site estático no GitHub Pages, `basePath: /meu_bolso`
  em produção, `trailingSlash: true`). **Sem** Server Actions, Route Handlers, cookies,
  `redirect()` de servidor ou rotas dinâmicas `[id]`: use `?id=` na URL
  (com `useSearchParams` dentro de `<Suspense>`).
- Todas as páginas são Client Components (`"use client"`).
- Dados: Dexie 4 (`src/db/database.ts`) + `useLiveQuery` (`dexie-react-hooks`): as telas se
  atualizam sozinhas quando o banco muda. Não existe TanStack Query.
- UI: Tailwind v4 + tokens em `src/app/globals.css`, componentes shadcn (`src/components/ui`,
  Base UI), ícones `lucide-react` (strokeWidth 1.75), gráficos `recharts`, toasts `sonner`.
- Backup: `fflate` (ZIP) + WebCrypto (AES-GCM/PBKDF2).

## Pastas

```
src/app/(app)/<rota>/page.tsx   rota fina: só compõe componentes da feature
src/features/<modulo>/          logic.ts (regras puras + testes), repo.ts (gravação), components/
src/db/                         types.ts (modelo), database.ts (esquema/migrações), catalog.ts (rótulos e listas), repo.ts (helpers)
src/components/common/          Sheet, useConfirm, Field, MoneyInput, NativeSelect, PageHeader, Panel, Stat, EmptyState, Money, Pill...
src/components/layout/          AppShell, nav.ts
src/lib/                        money.ts (centavos), dates.ts (YYYY-MM-DD), ids.ts, utils.ts
```

## Regras de dados

- **Dinheiro sempre em centavos inteiros** (`amountCents`). Formate com `formatMoney` ou `<Money>`.
  Entrada com `<MoneyInput>` (devolve centavos).
- **Datas** são strings `YYYY-MM-DD`; meses `YYYY-MM`. Use `src/lib/dates.ts`
  (`addMonths` não "transborda": 31/01 + 1 mês = 28/02). Nunca `toISOString()` para datas de calendário.
- Gravar com `createRecord`/`updateRecord` de `src/db/repo.ts` (preenchem id/createdAt/updatedAt).
  Várias gravações relacionadas: `db.transaction("rw", ...)`.
- Exclusão: confirmar com `useConfirm()`; documentos e registros financeiros podem ser apagados de verdade.
- Ids são UUID. Categorias padrão têm ids fixos (`cat-*`) e a pessoa física tem id `"pf"`.
- Migração de esquema: **nunca** editar `version(1)`; adicionar `version(2)` com `.upgrade()`.
- Não usar `localStorage` para dados (só a preferência de tema).
- Não registrar dados pessoais em `console.*`.

## Padrões de UI

- Tema claro padrão, escuro opcional: use tokens (`bg-card`, `text-muted-foreground`,
  `text-income`, `text-expense`, `bg-accent`, `border`…). **Nunca** cores fixas como `neutral-900`.
- Página: `<PageHeader title description actions />`, depois conteúdo em `<Panel>`/listas.
- Formulários em `<Sheet>` (bottom-sheet no celular, diálogo no desktop) com botões no `footer`.
  Campos com `<Field label>` + `Input`/`NativeSelect`/`MoneyInput`/`Textarea`.
- Listas no celular: linhas tocáveis (min. 44px), sem tabelas largas; no desktop pode usar grid.
- Estados vazios com `<EmptyState icon title description action />`.
- Feedback: `toast.success(...)` / `toast.error(...)` do `sonner`. Nunca `alert()`/`confirm()`.
- Textos em português do Brasil, tom direto.
