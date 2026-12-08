import type {
  AccountKind,
  AssetKind,
  Category,
  ContractKind,
  DebtKind,
  DocCategory,
  ObligationKind,
  PJNature,
} from "./types"

/**
 * Categorias padrão com ids FIXOS: assim dois dispositivos criam as mesmas
 * categorias e a mesclagem de backups não as duplica.
 */
type SeedCategory = Pick<Category, "id" | "name" | "kind" | "scope" | "color" | "systemKey">
export const DEFAULT_CATEGORIES: SeedCategory[] = [
  { id: "cat-salario", name: "Salário", kind: "income", scope: "pf", color: "#0F6E5E", systemKey: "salary" },
  { id: "cat-pro-labore", name: "Pró-labore", kind: "income", scope: "pf", color: "#1F8A70", systemKey: "pro_labore" },
  { id: "cat-lucros", name: "Distribuição de lucros", kind: "income", scope: "pf", color: "#3A9D7F", systemKey: "lucros" },
  { id: "cat-faturamento", name: "Faturamento", kind: "income", scope: "pj", color: "#0F6E5E", systemKey: "faturamento" },
  { id: "cat-rendimentos", name: "Rendimentos", kind: "income", scope: "ambos", color: "#5A8F7B", systemKey: null },
  { id: "cat-outras-receitas", name: "Outras receitas", kind: "income", scope: "ambos", color: "#7FA99B", systemKey: null },

  { id: "cat-moradia", name: "Moradia", kind: "expense", scope: "pf", color: "#8C5A3C", systemKey: null },
  { id: "cat-mercado", name: "Mercado", kind: "expense", scope: "pf", color: "#B5523B", systemKey: null },
  { id: "cat-combustivel", name: "Combustível", kind: "expense", scope: "pf", color: "#C47A2C", systemKey: null },
  { id: "cat-carro", name: "Carro", kind: "expense", scope: "pf", color: "#9A6B3F", systemKey: null },
  { id: "cat-financiamento", name: "Financiamento", kind: "expense", scope: "pf", color: "#7A4E8C", systemKey: null },
  { id: "cat-cartao", name: "Cartão", kind: "expense", scope: "pf", color: "#5B5F97", systemKey: null },
  { id: "cat-internet", name: "Internet", kind: "expense", scope: "ambos", color: "#3D6E99", systemKey: null },
  { id: "cat-energia", name: "Energia", kind: "expense", scope: "pf", color: "#C9A227", systemKey: null },
  { id: "cat-agua", name: "Água", kind: "expense", scope: "pf", color: "#4A90A4", systemKey: null },
  { id: "cat-saude", name: "Saúde", kind: "expense", scope: "pf", color: "#B0465C", systemKey: null },
  { id: "cat-educacao", name: "Educação", kind: "expense", scope: "pf", color: "#4F7A3A", systemKey: null },
  { id: "cat-lazer", name: "Lazer", kind: "expense", scope: "pf", color: "#D0785A", systemKey: null },
  { id: "cat-assinaturas", name: "Assinaturas", kind: "expense", scope: "ambos", color: "#6A6F8C", systemKey: null },
  { id: "cat-investimento", name: "Investimento", kind: "expense", scope: "pf", color: "#2F7F6F", systemKey: "investimento" },
  { id: "cat-reserva", name: "Reserva", kind: "expense", scope: "pf", color: "#41806F", systemKey: "reserva" },
  { id: "cat-impostos", name: "Impostos", kind: "expense", scope: "ambos", color: "#8A5A5A", systemKey: "impostos" },
  { id: "cat-das", name: "DAS (MEI)", kind: "expense", scope: "pj", color: "#8A5A5A", systemKey: "das" },
  { id: "cat-despesas-empresa", name: "Despesas da empresa", kind: "expense", scope: "pj", color: "#6B6B6B", systemKey: null },
  { id: "cat-outros", name: "Outros", kind: "expense", scope: "ambos", color: "#8B8F8A", systemKey: null },
]

/** Mapeia os nomes de categoria do app antigo (backup v1.x) para os ids novos. */
export const LEGACY_CATEGORY_MAP: Record<string, string> = {
  "Salário": "cat-salario",
  "Mercado": "cat-mercado",
  "Combustível": "cat-combustivel",
  "Financiamento": "cat-financiamento",
  "Cartão": "cat-cartao",
  "Internet": "cat-internet",
  "Energia": "cat-energia",
  "Água": "cat-agua",
  "Lazer": "cat-lazer",
  "Saúde": "cat-saude",
  "Investimento": "cat-investimento",
  "Reserva": "cat-reserva",
  "Carro": "cat-carro",
  "Outros": "cat-outros",
}

export const ACCOUNT_KIND_LABEL: Record<AccountKind, string> = {
  corrente: "Conta corrente",
  poupanca: "Poupança",
  investimento: "Investimentos",
  carteira: "Carteira / dinheiro",
  outro: "Outra",
}

export const ASSET_KIND_LABEL: Record<AssetKind, string> = {
  imovel: "Imóvel",
  veiculo: "Veículo",
  investimento: "Investimento",
  participacao: "Participação societária",
  outro: "Outro",
}

export const DEBT_KIND_LABEL: Record<DebtKind, string> = {
  financiamento_imovel: "Financiamento imobiliário",
  financiamento_veiculo: "Financiamento de veículo",
  emprestimo: "Empréstimo",
  consignado: "Consignado",
  parcelamento: "Parcelamento",
  outro: "Outra",
}

export const CONTRACT_KIND_LABEL: Record<ContractKind, string> = {
  prestacao_servicos: "Prestação de serviços",
  aluguel: "Aluguel",
  seguro: "Seguro",
  financiamento: "Financiamento",
  trabalho: "Trabalho",
  assinatura: "Assinatura",
  outro: "Outro",
}

export const PJ_NATURE_LABEL: Record<PJNature, string> = {
  faturamento: "Faturamento",
  pro_labore: "Pró-labore",
  distribuicao_lucros: "Distribuição de lucros",
  imposto: "Imposto",
  despesa_operacional: "Despesa operacional",
  outro: "Outro",
}

export const OBLIGATION_KIND_LABEL: Record<ObligationKind, string> = {
  das: "DAS",
  dasn_simei: "DASN-SIMEI",
  irpf: "IRPF",
  contrato: "Contrato",
  documento: "Documento",
  seguro: "Seguro",
  conta: "Conta",
  manual: "Tarefa",
}

export const DOC_CATEGORY_LABEL: Record<DocCategory, string> = {
  identidade: "Identidade",
  renda: "Renda",
  bancario: "Bancário",
  fiscal: "Fiscal",
  empresa: "Empresa",
  contrato: "Contratos",
  veiculo: "Veículos",
  imovel: "Imóveis",
  saude: "Saúde",
  seguro: "Seguros",
  garantia: "Garantias",
  comprovante: "Comprovantes",
  outro: "Outros",
}

/** Tipos de documento. `periodic` indica se costuma ter mês/ano de referência. */
export interface DocTypeInfo {
  id: string
  label: string
  category: DocCategory
  period?: "mensal" | "anual"
  hasExpiry?: boolean
}

export const DOC_TYPES: DocTypeInfo[] = [
  { id: "rg", label: "RG / Carteira de identidade", category: "identidade", hasExpiry: true },
  { id: "cnh", label: "CNH", category: "identidade", hasExpiry: true },
  { id: "cpf", label: "CPF", category: "identidade" },
  { id: "passaporte", label: "Passaporte", category: "identidade", hasExpiry: true },
  { id: "titulo_eleitor", label: "Título de eleitor", category: "identidade" },
  { id: "certidao", label: "Certidão (nascimento/casamento)", category: "identidade" },
  { id: "comprovante_residencia", label: "Comprovante de residência", category: "comprovante", period: "mensal" },

  { id: "extrato_bancario", label: "Extrato bancário", category: "bancario", period: "mensal" },
  { id: "comprovante_pagamento", label: "Comprovante de pagamento", category: "comprovante" },
  { id: "informe_rendimentos", label: "Informe de rendimentos", category: "renda", period: "anual" },
  { id: "holerite", label: "Holerite / contracheque", category: "renda", period: "mensal" },
  { id: "recibo_pro_labore", label: "Recibo de pró-labore", category: "renda", period: "mensal" },
  { id: "distribuicao_lucros", label: "Comprovante de distribuição de lucros", category: "renda", period: "mensal" },

  { id: "nota_fiscal", label: "Nota fiscal emitida", category: "fiscal", period: "mensal" },
  { id: "das", label: "DAS / comprovante de pagamento", category: "fiscal", period: "mensal" },
  { id: "dasn_simei", label: "DASN-SIMEI (declaração anual do MEI)", category: "fiscal", period: "anual" },
  { id: "dirpf", label: "Declaração de IRPF", category: "fiscal", period: "anual" },
  { id: "recibo_dirpf", label: "Recibo de entrega do IRPF", category: "fiscal", period: "anual" },
  { id: "decore", label: "DECORE (emitida por contador)", category: "renda", period: "mensal" },
  { id: "balanco_dre", label: "Balanço / DRE (contábil)", category: "fiscal", period: "anual" },

  { id: "ccmei", label: "CCMEI (Certificado do MEI)", category: "empresa" },
  { id: "cartao_cnpj", label: "Cartão CNPJ", category: "empresa" },
  { id: "contrato_social", label: "Contrato social / alteração", category: "empresa" },
  { id: "alvara", label: "Alvará / licença", category: "empresa", hasExpiry: true },

  { id: "contrato_servicos", label: "Contrato de prestação de serviços", category: "contrato" },
  { id: "contrato_aluguel", label: "Contrato de aluguel", category: "contrato" },
  { id: "contrato_outro", label: "Outro contrato", category: "contrato" },

  { id: "crlv", label: "CRLV (documento do veículo)", category: "veiculo", hasExpiry: true },
  { id: "ipva", label: "IPVA / licenciamento", category: "veiculo", period: "anual" },
  { id: "escritura", label: "Escritura / matrícula", category: "imovel" },
  { id: "iptu", label: "IPTU", category: "imovel", period: "anual" },

  { id: "apolice", label: "Apólice de seguro", category: "seguro", hasExpiry: true },
  { id: "garantia", label: "Termo de garantia / nota de compra", category: "garantia", hasExpiry: true },
  { id: "exame", label: "Exame / laudo", category: "saude" },
  { id: "outro", label: "Outro", category: "outro" },
]

export const DOC_TYPE_BY_ID: Record<string, DocTypeInfo> = Object.fromEntries(
  DOC_TYPES.map((t) => [t.id, t]),
)
