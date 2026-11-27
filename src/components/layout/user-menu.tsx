import { ArrowLeftRight, LogOut, Palette } from 'lucide-react'
import { useNavigate } from 'react-router'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { useAuth } from '@/contexts/auth-context'
import { ROLE_LABEL } from '@/lib/roles'
import { cn } from '@/lib/utils'
import { initials } from '@/utils/format'

export function UserMenu({ variant = 'sidebar' }: { variant?: 'sidebar' | 'header' }) {
  const { user, active, signOut } = useAuth()
  const navigate = useNavigate()
  if (!user) return null
  const name = user.profile.full_name || user.profile.email || 'Usuário'
  const canSwitch = user.memberships.length > 1 || user.isSuperadmin

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className={cn(
          'flex w-full items-center gap-3 rounded-lg p-2 text-left outline-none transition-colors',
          variant === 'sidebar' ? 'hover:bg-sidebar-accent focus-visible:bg-sidebar-accent' : 'hover:bg-muted',
        )}
        aria-label="Menu do usuário"
      >
        <Avatar className="size-9">
          <AvatarFallback>{initials(name)}</AvatarFallback>
        </Avatar>
        {variant === 'sidebar' && (
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-bold text-white">{name}</span>
            <span className="block truncate text-xs text-sidebar-muted">{active ? ROLE_LABEL[active.role] : user.isSuperadmin ? ROLE_LABEL.SUPERADMIN : ''}</span>
          </span>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent align={variant === 'sidebar' ? 'start' : 'end'} side={variant === 'sidebar' ? 'top' : 'bottom'}>
        <DropdownMenuLabel className="normal-case tracking-normal">
          <span className="block text-sm font-bold text-foreground">{name}</span>
          <span className="block text-xs font-normal">{user.profile.email}</span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        {canSwitch && (
          <DropdownMenuItem onSelect={() => navigate('/selecionar')}>
            <ArrowLeftRight /> Trocar condomínio ou perfil
          </DropdownMenuItem>
        )}
        <DropdownMenuItem onSelect={() => navigate('/marca')}>
          <Palette /> Identidade visual
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          className="text-destructive data-[highlighted]:bg-destructive/10"
          onSelect={async () => {
            await signOut()
            navigate('/entrar', { replace: true })
          }}
        >
          <LogOut /> Sair
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
