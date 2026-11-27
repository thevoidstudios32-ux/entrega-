import { useState, type ReactNode } from 'react'
import { Link, Outlet } from 'react-router'
import { Building2, Menu } from 'lucide-react'
import { Logo, BrandSymbol } from '@/components/brand/logo'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet'
import { useAuth } from '@/contexts/auth-context'
import { cn } from '@/lib/utils'
import type { NavSection } from './nav-config'
import { PreviewBanner } from './preview-banner'
import { SidebarNav } from './sidebar-nav'
import { UserMenu } from './user-menu'

interface AppShellProps {
  sections: NavSection[]
  areaLabel: string
  homePath: string
  /** Ação de destaque no cabeçalho (ex.: "Receber encomenda"). */
  headerAction?: ReactNode
  /** Navegação inferior em telas pequenas (área do morador). */
  bottomNav?: ReactNode
}

function CondoBadge() {
  const { active, user } = useAuth()
  const label = active?.condominium.name ?? (user?.isSuperadmin ? 'Plataforma' : '')
  if (!label) return null
  return (
    <div className="flex items-center gap-2 rounded-lg border border-sidebar-border bg-white/5 px-3 py-2">
      <Building2 className="size-4 shrink-0 text-sidebar-highlight" aria-hidden />
      <span className="truncate text-sm font-semibold text-white" title={label}>
        {label}
      </span>
    </div>
  )
}

function SidebarContent({ sections, areaLabel, homePath, onNavigate }: Pick<AppShellProps, 'sections' | 'areaLabel' | 'homePath'> & { onNavigate?: () => void }) {
  const { user } = useAuth()
  return (
    <div className="flex h-full flex-col gap-5 bg-sidebar px-3 py-5 text-sidebar-foreground">
      <Link to={homePath} className="px-2" onClick={onNavigate} aria-label="Início">
        <Logo tone="dark" className="h-9 w-auto" />
      </Link>
      <div className="flex flex-col gap-1.5 px-1">
        <p className="px-1 text-[11px] font-bold uppercase tracking-wider text-sidebar-muted">{areaLabel}</p>
        <CondoBadge />
      </div>
      <div className="-mx-1 flex-1 overflow-y-auto px-1">
        <SidebarNav sections={sections} showSuperadmin={Boolean(user?.isSuperadmin)} onNavigate={onNavigate} />
      </div>
      <div className="border-t border-sidebar-border pt-3">
        <UserMenu />
      </div>
    </div>
  )
}

export function AppShell({ sections, areaLabel, homePath, headerAction, bottomNav }: AppShellProps) {
  const [open, setOpen] = useState(false)
  return (
    <div className="flex min-h-dvh flex-col">
      <PreviewBanner />
      <div className="flex flex-1">
        <aside className="hidden w-64 shrink-0 bg-sidebar lg:block">
          <div className="sticky top-0 h-dvh">
            <SidebarContent sections={sections} areaLabel={areaLabel} homePath={homePath} />
          </div>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b bg-background/90 px-4 backdrop-blur lg:hidden">
            <Sheet open={open} onOpenChange={setOpen}>
              <Button variant="ghost" size="icon" aria-label="Abrir menu" onClick={() => setOpen(true)}>
                <Menu className="size-5" />
              </Button>
              <SheetContent className="bg-sidebar text-sidebar-foreground">
                <SheetTitle className="sr-only">Menu</SheetTitle>
                <SheetDescription className="sr-only">Navegação do entregaí</SheetDescription>
                <SidebarContent sections={sections} areaLabel={areaLabel} homePath={homePath} onNavigate={() => setOpen(false)} />
              </SheetContent>
            </Sheet>
            <Link to={homePath} aria-label="Início" className="flex items-center">
              <BrandSymbol className="size-8" />
            </Link>
            <span className="truncate text-sm font-bold">{areaLabel}</span>
            <div className="ml-auto flex items-center gap-2">
              {headerAction}
              <div className="w-11">
                <UserMenu variant="header" />
              </div>
            </div>
          </header>

          {headerAction && (
            <div className="hidden items-center justify-end gap-2 border-b bg-card/60 px-8 py-3 lg:flex">{headerAction}</div>
          )}

          <main className={cn('flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8', bottomNav && 'pb-24 lg:pb-8')}>
            <div className="mx-auto w-full max-w-6xl">
              <Outlet />
            </div>
          </main>
        </div>
      </div>
      {bottomNav}
    </div>
  )
}
