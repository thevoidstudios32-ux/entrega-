import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { api } from '@/services'
import type { AppRole, MembershipWithCondominium, UserContext } from '@/types/domain'

const ACTIVE_KEY = 'entregai.activeMembership'

type Status = 'loading' | 'signed-out' | 'signed-in' | 'error'

export interface AuthState {
  status: Status
  error: string | null
  user: UserContext | null
  /** Vínculo ativo (condomínio + papel) escolhido pelo usuário. */
  active: MembershipWithCondominium | null
  /** Papéis disponíveis para o usuário (inclui SUPERADMIN). */
  roles: AppRole[]
  /** Último evento de autenticação (ex.: PASSWORD_RECOVERY). */
  lastEvent: string | null
  selectMembership: (membershipId: string) => void
  signOut: () => Promise<void>
  refresh: () => Promise<void>
}

const AuthContext = createContext<AuthState | null>(null)

function readActive(): string | null {
  try {
    return localStorage.getItem(ACTIVE_KEY)
  } catch {
    return null
  }
}
function writeActive(id: string | null) {
  try {
    if (id) localStorage.setItem(ACTIVE_KEY, id)
    else localStorage.removeItem(ACTIVE_KEY)
  } catch {
    /* preferência local apenas */
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Status>(api ? 'loading' : 'signed-out')
  const [error, setError] = useState<string | null>(null)
  const [user, setUser] = useState<UserContext | null>(null)
  const [activeId, setActiveId] = useState<string | null>(readActive)
  const [lastEvent, setLastEvent] = useState<string | null>(null)

  const load = useCallback(async (userId: string | null) => {
    if (!api || !userId) {
      setUser(null)
      setStatus('signed-out')
      return
    }
    try {
      const ctx = await api.loadUserContext(userId)
      setUser(ctx)
      setError(null)
      setStatus('signed-in')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Falha ao carregar o perfil')
      setStatus('error')
    }
  }, [])

  useEffect(() => {
    if (!api) return
    let cancelled = false
    api.getCurrentUserId().then((id) => {
      if (!cancelled) void load(id)
    })
    const unsubscribe = api.onAuthStateChange((id, event) => {
      setLastEvent(event)
      if (event === 'TOKEN_REFRESHED' || event === 'USER_UPDATED') return
      // Evita chamadas ao Supabase dentro do callback de auth (recomendação oficial).
      setTimeout(() => void load(id), 0)
    })
    return () => {
      cancelled = true
      unsubscribe()
    }
  }, [load])

  const active = useMemo(() => {
    if (!user) return null
    const found = user.memberships.find((m) => m.id === activeId)
    if (found) return found
    return user.memberships.length === 1 ? user.memberships[0]! : null
  }, [user, activeId])

  const roles = useMemo<AppRole[]>(() => {
    if (!user) return []
    const set = new Set<AppRole>(user.memberships.map((m) => m.role))
    if (user.isSuperadmin) set.add('SUPERADMIN')
    return [...set]
  }, [user])

  const selectMembership = useCallback((id: string) => {
    setActiveId(id)
    writeActive(id)
  }, [])

  const signOut = useCallback(async () => {
    writeActive(null)
    setActiveId(null)
    await api?.signOut()
    setUser(null)
    setStatus('signed-out')
  }, [])

  const refresh = useCallback(async () => {
    if (!api) return
    await load(await api.getCurrentUserId())
  }, [load])

  const value = useMemo<AuthState>(
    () => ({ status, error, user, active, roles, lastEvent, selectMembership, signOut, refresh }),
    [status, error, user, active, roles, lastEvent, selectMembership, signOut, refresh],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth deve ser usado dentro de <AuthProvider>')
  return ctx
}

/** Condomínio ativo (garantido dentro das áreas protegidas). */
export function useActiveCondominium() {
  const { active } = useAuth()
  if (!active) throw new Error('Nenhum condomínio ativo selecionado')
  return active
}
