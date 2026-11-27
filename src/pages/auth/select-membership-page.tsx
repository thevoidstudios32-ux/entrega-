import { useNavigate } from 'react-router'
import { Building2, ChevronRight, Globe, LogOut } from 'lucide-react'
import { EmptyState } from '@/components/common/states'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { useAuth } from '@/contexts/auth-context'
import { ROLE_HOME, ROLE_LABEL } from '@/lib/roles'
import { AuthLayout } from './auth-layout'

/** Usuário com mais de um vínculo escolhe condomínio + perfil. */
export default function SelectMembershipPage() {
  const { user, selectMembership, signOut } = useAuth()
  const navigate = useNavigate()
  if (!user) return null

  return (
    <AuthLayout title={`Olá, ${user.profile.full_name.split(' ')[0] || 'bem-vindo'}`} description="Escolha onde você quer entrar agora.">
      <div className="flex flex-col gap-2.5">
        {user.memberships.length === 0 && !user.isSuperadmin && (
          <EmptyState
            icon={Building2}
            title="Nenhum condomínio vinculado"
            description="Sua conta ainda não foi vinculada a um condomínio. Procure a administração do seu condomínio."
          />
        )}
        {user.isSuperadmin && (
          <Card>
            <button className="flex w-full items-center gap-3 p-4 text-left" onClick={() => navigate(ROLE_HOME.SUPERADMIN)}>
              <span className="flex size-10 items-center justify-center rounded-lg bg-accent/25 text-brand-deep">
                <Globe className="size-5" aria-hidden />
              </span>
              <span className="flex-1 font-bold">{ROLE_LABEL.SUPERADMIN}</span>
              <ChevronRight className="size-5 text-muted-foreground" aria-hidden />
            </button>
          </Card>
        )}
        {user.memberships.map((m) => (
          <Card key={m.id} className="transition-colors hover:border-primary/40">
            <button
              className="flex w-full items-center gap-3 p-4 text-left"
              onClick={() => {
                selectMembership(m.id)
                navigate(ROLE_HOME[m.role], { replace: true })
              }}
            >
              <span className="flex size-10 items-center justify-center rounded-lg bg-secondary text-primary">
                <Building2 className="size-5" aria-hidden />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-bold">{m.condominium.name}</span>
                <span className="block text-xs text-muted-foreground">
                  {[m.condominium.city, m.condominium.state].filter(Boolean).join(' / ')}
                </span>
              </span>
              <Badge variant="neutral">{ROLE_LABEL[m.role]}</Badge>
              <ChevronRight className="size-5 text-muted-foreground" aria-hidden />
            </button>
          </Card>
        ))}
        <Button variant="ghost" className="mt-2 self-start" onClick={() => void signOut()}>
          <LogOut /> Sair
        </Button>
      </div>
    </AuthLayout>
  )
}
