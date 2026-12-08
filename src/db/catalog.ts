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
  { id: "cat-salario", name: "Salário", kind: "income", scope: "pf", color: "#5048E5", systemKey: "salary" },
  { id: "cat-pro-labore", name: "Pró-labore", kind: "income", scope: "pf", color: "#6D67F0", systemKey: "pro_labore" },
  { id: "cat-lucros", name: "Distribuição de lucros", kind: "income", scope: "pf", color: "#8B85FF", systemKey: "lucros" },
  { id: "cat-faturamento", name: "Faturamento", kind: "income", scope: "pj", color: "#3E7BFA", systemKey: "faturamento" },
  { id: "cat-rendimentos", name: "Rendimentos", kind: "income", scope: "ambos", color: "#22B8A7", systemKey: null },
  { id: "cat-outras-receitas", name: "Outras receitas", kind: "income", scope: "ambos", color: "#7FA0C9", systemKey: null },

  { id: "cat-moradia", name: "Moradia", kind: "expense", scope: "pf", color: "#F07167", systemKey: null },
  { id: "cat-mercado", name: "Mercado", kind: "expense", scope: "pf", color: "#FF9F43", systemKey: null },
  { id: "cat-combustivel", name: "Combustível", kind: "expense", scope: "pf", color: "#F4B740", systemKey: null },
  { id: "cat-carro", name: "Carro", kind: "expense", scope: "pf", color: "#C08457", systemKey: null },
  { id: "cat-financiamento", name: "Financiamento", kind: "expense", scope: "pf", color: "#9B6BDF", systemKey: null },
  { id: "cat-cartao", name: "Cartão", kind: "expense", scope: "pf", color: "#5B5F97", systemKey: null },
  { id: "cat-internet", name: "Internet", kind: "expense", scope: "ambos", color: "#3E7BFA", systemKey: null },
  { id: "cat-energia", name: "Energia", kind: "expense", scope: "pf", color: "#E9B949", systemKey: null },
  { id: "cat-agua", name: "Água", kind: "expense", scope: "pf", color: "#38BDF8", systemKey: null },
  { id: "cat-saude", name: "Saúde", kind: "expense", scope: "pf", color: "#EF476F", systemKey: null },
  { id: "cat-educacao", name: "Educação", kind: "expense", scope: "pf", color: "#10B981", systemKey: null },
  { id: "cat-lazer", name: "Lazer", kind: "expense", scope: "pf", color: "#FF7AA2", systemKey: null },
  { id: "cat-assinaturas", name: "Assinaturas", kind: "expense", scope: "ambos", color: "#8D99AE", systemKey: null },
  { id: "cat-investimento", name: "Investimento", kind: "expense", scope: "pf", color: "#22B8A7", systemKey: "investimento" },
  { id: "cat-reserva", name: "Reserva", kind: "expense", scope: "pf", color: "#4D7CFE", systemKey: "reserva" },
  { id: "cat-impostos", name: "Impostos", kind: "expense", scope: "ambos", color: "#B5838D", systemKey: "impostos" },
  { id: "cat-das", name: "DAS (MEI)", kind: "expense", scope: "pj", color: "#B5838D", systemKey: "das" },
  { id: "cat-despesas-empresa", name: "Despesas da empresa", kind: "expense", scope: "pj", color: "#7B8099", systemKey: null },
  { id: "cat-outros", name: "Outros", kind: "expense", scope: "ambos", color: "#A0A4B8", systemKey: null },
]

/** Cores da paleta anterior (verde), usadas na migração v2 para recolorir categorias não editadas. */
export const PREVIOUS_CATEGORY_COLORS: Record<string, string> = {
  "cat-salario": "#0F6E5E",
  "cat-pro-labore": "#1F8A70",
  "cat-lucros": "#3A9D7F",
  "cat-faturamento": "#0F6E5E",
  "cat-rendimentos": "#5A8F7B",
  "cat-outras-receitas": "#7FA99B",
  "cat-moradia": "#8C5A3C",
  "cat-mercado": "#B5523B",
  "cat-combustivel": "#C47A2C",
  "cat-carro": "#9A6B3F",
  "cat-financiamento": "#7A4E8C",
  "cat-cartao": "#5B5F97",
  "cat-internet": "#3D6E99",
  "cat-energia": "#C9A227",
  "cat-agua": "#4A90A4",
  "cat-saude": "#B0465C",
  "cat-educacao": "#4F7A3A",
  "cat-lazer": "#D0785A",
  "cat-assinaturas": "#6A6F8C",
  "cat-investimento": "#2F7F6F",
  "cat-reserva": "#41806F",
  "cat-impostos": "#8A5A5A",
  "cat-das": "#8A5A5A",
  "cat-despesas-empresa": "#6B6B6B",
  "cat-outros": "#8B8F8A"
}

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
