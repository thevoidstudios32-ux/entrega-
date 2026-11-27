import type { ReactNode } from 'react'
import { Navigate, Outlet, useLocation } from 'react-router'
import { FullPageLoader } from '@/components/common/states'
import { useAuth } from '@/contexts/auth-context'
import { AREA_ROLES, ROLE_HOME, type Area } from '@/lib/roles'
import { ErrorScreen } from '@/pages/public/error-screen'

/** Exige sessão autenticada. */
export function RequireAuth({ children }: { children?: ReactNode }) {
  const { status, error, refresh } = useAuth()
  const location = useLocation()
  if (status === 'loading') return <FullPageLoader />
  if (status === 'error') return <ErrorScreen message={error ?? 'Erro ao carregar sua conta.'} onRetry={refresh} />
  if (status === 'signed-out') return <Navigate to="/entrar" replace state={{ from: location.pathname }} />
  return children ?? <Outlet />
}

/**
 * Exige um vínculo ativo compatível com a área. A interface apenas ORGANIZA o
 * acesso: a autorização real é aplicada pelo banco (RLS e RPCs).
 */
export function RequireArea({ area }: { area: Area }) {
  const { active, user } = useAuth()
  const allowed: readonly string[] = AREA_ROLES[area]
  if (!user) return <Navigate to="/entrar" replace />
  if (area === 'admin' && user.isSuperadmin && !active) return <Outlet />
  if (!active) return <Navigate to="/selecionar" replace />
  if (!allowed.includes(active.role) && !(area === 'admin' && user.isSuperadmin)) {
    return <Navigate to={ROLE_HOME[active.role]} replace />
  }
  return <Outlet />
}

/** Redireciona "/" para a área adequada. */
export function HomeRedirect() {
  const { status, user, active } = useAuth()
  if (status === 'loading') return <FullPageLoader />
  if (status !== 'signed-in' || !user) return <Navigate to="/entrar" replace />
  if (active) return <Navigate to={ROLE_HOME[active.role]} replace />
  if (user.memberships.length === 0 && user.isSuperadmin) return <Navigate to={ROLE_HOME.SUPERADMIN} replace />
  return <Navigate to="/selecionar" replace />
}
