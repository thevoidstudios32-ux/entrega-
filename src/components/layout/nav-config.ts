import {
  BarChart3,
  Bell,
  Building,
  Building2,
  DoorOpen,
  History,
  KeyRound,
  LayoutDashboard,
  Package,
  PackagePlus,
  PackageSearch,
  ScanLine,
  Search,
  Settings,
  TriangleAlert,
  UserCog,
  Users,
  Warehouse,
  type LucideIcon,
} from 'lucide-react'

export interface NavItem {
  to: string
  label: string
  icon: LucideIcon
  end?: boolean
  /** Exibido somente para SUPERADMIN. */
  superadminOnly?: boolean
}

export interface NavSection {
  title?: string
  items: NavItem[]
}

export const ADMIN_NAV: NavSection[] = [
  { items: [{ to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true }] },
  {
    title: 'Cadastros',
    items: [
      { to: '/admin/condominios', label: 'Condomínios', icon: Building2 },
      { to: '/admin/blocos', label: 'Blocos', icon: Building },
      { to: '/admin/unidades', label: 'Unidades', icon: DoorOpen },
      { to: '/admin/moradores', label: 'Moradores', icon: Users },
      { to: '/admin/funcionarios', label: 'Funcionários', icon: UserCog },
      { to: '/admin/locais', label: 'Locais de armazenamento', icon: Warehouse },
    ],
  },
  {
    title: 'Gestão',
    items: [
      { to: '/admin/relatorios', label: 'Relatórios', icon: BarChart3 },
      { to: '/admin/configuracoes', label: 'Configurações', icon: Settings },
    ],
  },
]

export const RECEPTION_NAV: NavSection[] = [
  {
    items: [
      { to: '/portaria', label: 'Painel', icon: LayoutDashboard, end: true },
      { to: '/portaria/receber', label: 'Receber encomenda', icon: PackagePlus },
      { to: '/portaria/retirada', label: 'Retirada', icon: ScanLine },
    ],
  },
  {
    title: 'Encomendas',
    items: [
      { to: '/portaria/pendentes', label: 'Pendentes', icon: PackageSearch },
      { to: '/portaria/buscar', label: 'Buscar', icon: Search },
      { to: '/portaria/ocorrencias', label: 'Ocorrências', icon: TriangleAlert },
      { to: '/portaria/historico', label: 'Histórico', icon: History },
    ],
  },
]

export const RESIDENT_NAV: NavSection[] = [
  {
    items: [
      { to: '/morador', label: 'Minhas encomendas', icon: Package, end: true },
      { to: '/morador/autorizacoes', label: 'Autorizações', icon: KeyRound },
      { to: '/morador/historico', label: 'Histórico', icon: History },
      { to: '/morador/notificacoes', label: 'Notificações', icon: Bell },
    ],
  },
]
