import {
  ArrowLeftRight,
  BarChart3,
  Briefcase,
  CalendarClock,
  CreditCard,
  FileCheck2,
  FileSignature,
  FolderLock,
  Home,
  Landmark,
  PiggyBank,
  Receipt,
  Settings,
  Target,
  TrendingDown,
  Building2,
  Calculator,
  type LucideIcon,
} from "lucide-react"

export interface NavItem {
  label: string
  href: string
  icon: LucideIcon
}

export interface NavGroup {
  label?: string
  items: NavItem[]
}

export const NAV_GROUPS: NavGroup[] = [
  {
    items: [
      { label: "Início", href: "/", icon: Home },
      { label: "Agenda", href: "/agenda/", icon: CalendarClock },
    ],
  },
  {
    label: "Finanças",
    items: [
      { label: "Movimentações", href: "/movimentacoes/", icon: ArrowLeftRight },
      { label: "Contas", href: "/contas/", icon: Landmark },
      { label: "Cartões", href: "/cartoes/", icon: CreditCard },
      { label: "Orçamentos", href: "/orcamentos/", icon: PiggyBank },
      { label: "Metas", href: "/metas/", icon: Target },
      { label: "Patrimônio", href: "/patrimonio/", icon: Building2 },
      { label: "Dívidas", href: "/dividas/", icon: TrendingDown },
    ],
  },
  {
    label: "Empresa",
    items: [
      { label: "Meu MEI", href: "/empresa/", icon: Briefcase },
      { label: "Notas fiscais", href: "/empresa/notas/", icon: Receipt },
      { label: "Contratos", href: "/contratos/", icon: FileSignature },
    ],
  },
  {
    label: "Cofre",
    items: [
      { label: "Documentos", href: "/cofre/", icon: FolderLock },
      { label: "Comprovação de renda", href: "/renda/", icon: FileCheck2 },
    ],
  },
  {
    label: "Análise",
    items: [
      { label: "Relatórios", href: "/relatorios/", icon: BarChart3 },
      { label: "Ferramentas", href: "/ferramentas/", icon: Calculator },
    ],
  },
]

export const SETTINGS_ITEM: NavItem = { label: "Ajustes", href: "/ajustes/", icon: Settings }

/** Itens fixos da barra inferior no celular (o "+" e "Mais" ficam entre/depois). */
export const MOBILE_PRIMARY: NavItem[] = [
  { label: "Início", href: "/", icon: Home },
  { label: "Movimentos", href: "/movimentacoes/", icon: ArrowLeftRight },
  { label: "Cofre", href: "/cofre/", icon: FolderLock },
]

export function isActive(pathname: string, href: string): boolean {
  const norm = (p: string) => (p.endsWith("/") ? p : `${p}/`)
  const p = norm(pathname)
  if (href === "/") return p === "/"
  // "/empresa/" não deve ficar ativo em "/empresa/notas/"
  if (href === "/empresa/") return p === "/empresa/"
  return p.startsWith(norm(href))
}
