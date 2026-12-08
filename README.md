# Meu Bolso

Aplicativo pessoal para organizar finanças, documentos, obrigações fiscais e o MEI.
**Todos os dados ficam somente no dispositivo** (IndexedDB do navegador). Não há servidor,
login ou sincronização: computador e celular são independentes e trocam dados por
**backup criptografado** (Ajustes → Backup).

Publicado como PWA no GitHub Pages: https://carlospinellowork.github.io/meu_bolso/

## Funcionalidades

- **Finanças PF:** movimentações (únicas, parceladas e recorrentes), contas, cartões e faturas,
  orçamentos, metas, patrimônio, dívidas, planejamento do saldo e gasto diário seguro.
- **Empresa (MEI):** cadastro do CNPJ, faturamento x limite, notas fiscais, pró-labore e
  distribuição de lucros, situação do DAS, contratos.
- **Cofre:** fotos e PDFs de documentos, com categorias, validade, busca e vínculos.
- **Comprovação de renda:** checklist por período, com documentos faltantes e finalidade de cada um.
- **Agenda:** DAS, DASN-SIMEI, IRPF (regras com fonte e status de confirmação), vencimentos de
  contratos e documentos e tarefas manuais.
- **Backup:** ZIP com dados e arquivos, AES-256-GCM com senha, verificação SHA-256, prévia,
  mesclar ou substituir de forma atômica. Também importa o JSON da versão antiga.
- **Offline:** service worker com pré-cache completo; instalável no celular.

## Desenvolvimento

```bash
npm install
npm run dev        # http://localhost:3000
npm test           # testes (Vitest + fake-indexeddb)
npm run build      # export estático em out/ + service worker
```

O deploy é feito pelo GitHub Actions a cada push na `main` (`.github/workflows/deploy.yml`).
Arquitetura e convenções: [docs/ARQUITETURA.md](docs/ARQUITETURA.md).

## Segurança e riscos

Veja Ajustes → "Riscos do armazenamento local" no app. Em resumo: limpar os dados do navegador
apaga tudo; faça backups regulares; os dados não são criptografados no aparelho (a proteção é o
bloqueio de tela); a senha do backup não tem recuperação.
