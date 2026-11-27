import { NavLink } from 'react-router'
import { cn } from '@/lib/utils'
import type { NavItem } from './nav-config'

/** Navegação inferior para smartphones (área do morador). */
export function BottomNav({ items }: { items: NavItem[] }) {
  return (
    <nav
      aria-label="Navegação"
      className="fixed inset-x-0 bottom-0 z-30 grid border-t bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden"
      style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}
    >
      {items.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          end={item.end}
          className={({ isActive }) =>
            cn(
              'flex min-h-16 flex-col items-center justify-center gap-1 text-[11px] font-bold',
              isActive ? 'text-primary' : 'text-muted-foreground',
            )
          }
        >
          {({ isActive }) => (
            <>
              <span className={cn('flex h-7 w-12 items-center justify-center rounded-full', isActive && 'bg-primary/10')}>
                <item.icon className="size-5" />
              </span>
              <span className="truncate">{item.label.replace('Minhas encomendas', 'Encomendas')}</span>
            </>
          )}
        </NavLink>
      ))}
    </nav>
  )
}
