import type { ISODate, YearMonth } from "@/lib/dates"
import type { Cents } from "@/lib/money"

/** Campos comuns a todos os registros. `id` é UUID gerado no dispositivo. */
export interface Base {
  id: string
  createdAt: string // ISO timestamp
  updatedAt: string // ISO timestamp
  archivedAt?: string | null
}

// ───────────────────────── Titulares ─────────────────────────

export type EntityType = "pf" | "pj"
export interface Entity extends Base {
  type: EntityType
  name: string
}
/** Id fixo da pessoa física (criada na primeira abertura). */
export const PF_ENTITY_ID = "pf"

export type TaxRegime = "mei" | "simples" | "presumido" | "real"
export type CompanyStatus = "ativa" | "suspensa" | "inapta" | "baixada" | "nula"
export interface Company extends Base {
  entityId: string
  cnpj: string // só dígitos
  razaoSocial: string
  nomeFantasia?: string
  cnaePrincipal?: string
  cnaesSecundarios?: string[]
  regime: TaxRegime
  situacao: CompanyStatus
  abertura?: ISODate
  municipio?: string
  uf?: string
  inscricaoMunicipal?: string
  /** Valor mensal do DAS pago (referência para a agenda). */
  dasMonthlyCents?: Cents
  notes?: string
}

// ───────────────────────── Finanças ─────────────────────────

export type AccountKind = "corrente" | "poupanca" | "investimento" | "carteira" | "outro"
export interface Account extends Base {
  entityId: string
  name: string
  institution?: string
  kind: AccountKind
  openingBalanceCents: Cents
  openingDate: ISODate
  color?: string
}

export interface Card extends Base {
  entityId: string
  name: string
  institution?: string
  limitCents?: Cents
  closingDay: number // dia do fechamento
  dueDay: number // dia do vencimento
  paymentAccountId?: string | null
  color?: string
}

/** Situação de uma fatura (o valor é derivado dos lançamentos do cartão). */
export interface CardStatement extends Base {
  cardId: string
  month: YearMonth // mês de vencimento da fatura
  paidAt?: ISODate | null
  paidFromAccountId?: string | null
  paidAmountCents?: Cents | null
}

export type CategoryKind = "income" | "expense"
export type CategoryScope = "pf" | "pj" | "ambos"
export interface Category extends Base {
  name: string
  kind: CategoryKind
  scope: CategoryScope
  color: string
  icon?: string
  /** Papel especial usado em cálculos (ex.: "salary"). */
  systemKey?: string | null
}

export type TxType = "income" | "expense" | "transfer"
export type TxStatus = "paid" | "planned"
export type PJNature =
  | "faturamento"
  | "pro_labore"
  | "distribuicao_lucros"
  | "imposto"
  | "despesa_operacional"
  | "outro"

export interface Transaction extends Base {
  entityId: string
  type: TxType
  /** Sempre positivo; o sinal vem de `type`. */
  amountCents: Cents
  date: ISODate
  description: string
  categoryId?: string | null
  accountId?: string | null
  /** Destino de uma transferência. */
  toAccountId?: string | null
  cardId?: string | null
  /** Para compras no cartão: mês de vencimento da fatura em que entra. */
  statementMonth?: YearMonth | null
  status: TxStatus
  recurrenceId?: string | null
  recurrenceMonth?: YearMonth | null
  installmentGroupId?: string | null
  installmentN?: number | null
  installmentTotal?: number | null
  pjNature?: PJNature | null
  notes?: string
}

export interface Recurrence extends Base {
  entityId: string
  type: "income" | "expense"
  description: string
  amountCents: Cents
  categoryId?: string | null
  accountId?: string | null
  cardId?: string | null
  pjNature?: PJNature | null
  dayOfMonth: number
  startMonth: YearMonth
  endMonth?: YearMonth | null
  /** Último mês já gerado como lançamento previsto. */
  lastGeneratedMonth?: YearMonth | null
  active: boolean
}

export interface Budget extends Base {
  categoryId: string
  month: YearMonth
  limitCents: Cents
}

export interface Goal extends Base {
  title: string
  targetCents: Cents
  currentCents: Cents
  deadline?: ISODate | null
  /** "reserve" identifica a reserva de emergência. */
  systemKey?: string | null
  color?: string
}

export interface Allocation extends Base {
  month: YearMonth
  description: string
  amountCents: Cents
}

export type AssetKind = "imovel" | "veiculo" | "investimento" | "participacao" | "outro"
export interface Asset extends Base {
  entityId: string
  kind: AssetKind
  name: string
  valueCents: Cents
  valuedAt: ISODate
  acquiredAt?: ISODate | null
  acquisitionCents?: Cents | null
  notes?: string
}

export type DebtKind =
  | "financiamento_imovel"
  | "financiamento_veiculo"
  | "emprestimo"
  | "consignado"
  | "parcelamento"
  | "outro"
export interface Debt extends Base {
  entityId: string
  kind: DebtKind
  name: string
  lender?: string
  principalCents: Cents
  /** Saldo devedor informado pelo usuário (atualizado manualmente). */
  balanceCents: Cents
  balanceAt: ISODate
  monthlyRatePct?: number | null
  installmentsTotal: number
  installmentsPaid: number
  installmentCents: Cents
  dueDay: number
  recurrenceId?: string | null
  notes?: string
}

// ───────────────────────── Empresa ─────────────────────────

export interface FiscalInvoice extends Base {
  companyId: string
  number: string
  issueDate: ISODate
  clientName: string
  clientDoc?: string
  amountCents: Cents
  status: "emitida" | "cancelada"
  serviceDescription?: string
  /** Recebimento correspondente (lançamento de faturamento). */
  transactionId?: string | null
}

export type ContractKind =
  | "prestacao_servicos"
  | "aluguel"
  | "seguro"
  | "financiamento"
  | "trabalho"
  | "assinatura"
  | "outro"
export interface Contract extends Base {
  entityId: string
  title: string
  counterparty: string
  kind: ContractKind
  startDate: ISODate
  endDate?: ISODate | null
  valueCents?: Cents | null
  periodicity?: "mensal" | "anual" | "unico" | null
  autoRenew: boolean
  noticeDays?: number | null
  notes?: string
}

// ───────────────────────── Cofre ─────────────────────────

export type DocCategory =
  | "identidade"
  | "renda"
  | "bancario"
  | "fiscal"
  | "empresa"
  | "contrato"
  | "veiculo"
  | "imovel"
  | "saude"
  | "seguro"
  | "garantia"
  | "comprovante"
  | "outro"

export interface DocumentRecord extends Base {
  title: string
  category: DocCategory
  /** Tipo específico (ver DOC_TYPES em db/catalog.ts), usado na comprovação de renda. */
  docType?: string | null
  entityId?: string | null
  issueDate?: ISODate | null
  expiryDate?: ISODate | null
  /** Mês de referência (extratos, notas, pró-labore). */
  periodRef?: YearMonth | null
  /** Ano de referência (declarações anuais). */
  yearRef?: number | null
  tags: string[]
  notes?: string
  fileCount: number
  totalSize: number
  coverFileId?: string | null
  /** Texto normalizado para busca (título, tags, notas, nome dos arquivos). */
  searchText: string
}

export interface FileRecord extends Base {
  documentId: string
  name: string
  mime: string
  size: number
  sha256: string
  blob: Blob
  thumb?: Blob | null
  width?: number | null
  height?: number | null
}

export type LinkTarget =
  | "transaction"
  | "contract"
  | "asset"
  | "debt"
  | "fiscalInvoice"
  | "obligation"
  | "company"
  | "account"
  | "card"
export interface Link extends Base {
  documentId: string
  targetType: LinkTarget
  targetId: string
}

// ───────────────────────── Agenda ─────────────────────────

export type ObligationKind =
  | "das"
  | "dasn_simei"
  | "irpf"
  | "contrato"
  | "documento"
  | "seguro"
  | "conta"
  | "manual"
export interface Obligation extends Base {
  title: string
  kind: ObligationKind
  dueDate: ISODate
  entityId?: string | null
  /** regra = gerada por regra fiscal; derivada = de contrato/documento; manual = cadastrada. */
  origin: "regra" | "derivada" | "manual"
  confirmation: "confirmada" | "pendente_confirmacao"
  ruleId?: string | null
  ruleVersion?: string | null
  /** Chave única para não gerar duplicado (ex.: "das:2026-12"). */
  ruleKey?: string | null
  sourceTable?: string | null
  sourceId?: string | null
  sourceUrl?: string | null
  amountCents?: Cents | null
  doneAt?: ISODate | null
  notes?: string
}

export interface Setting {
  key: string
  value: unknown
}
