import { NavLink } from 'react-router'
import { cn } from '@/lib/utils'
import type { NavSection } from './nav-config'

export function SidebarNav({ sections, showSuperadmin, onNavigate }: { sections: NavSection[]; showSuperadmin: boolean; onNavigate?: () => void }) {
  return (
    <nav aria-label="Navegação principal" className="flex flex-col gap-5">
      {sections.map((section, i) => (
        <div key={section.title ?? i} className="flex flex-col gap-0.5">
          {section.title && (
            <p className="px-3 pb-1.5 text-[11px] font-bold uppercase tracking-wider text-sidebar-muted">{section.title}</p>
          )}
          {section.items
            .filter((item) => !item.superadminOnly || showSuperadmin)
            .map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={onNavigate}
                className={({ isActive }) =>
                  cn(
                    'group relative flex min-h-10 items-center gap-3 rounded-lg px-3 text-sm font-semibold transition-colors',
                    isActive
                      ? 'bg-sidebar-accent text-white'
                      : 'text-sidebar-foreground/85 hover:bg-sidebar-accent/60 hover:text-white',
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    {isActive && <span aria-hidden className="absolute inset-y-2 left-0 w-1 rounded-r-full bg-sidebar-highlight" />}
                    <item.icon className={cn('size-[18px] shrink-0', isActive ? 'text-sidebar-highlight' : 'text-sidebar-muted group-hover:text-white')} />
                    <span className="truncate">{item.label}</span>
                  </>
                )}
              </NavLink>
            ))}
        </div>
      ))}
    </nav>
  )
}
