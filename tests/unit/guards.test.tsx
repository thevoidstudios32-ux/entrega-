import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { AuthState } from '@/contexts/auth-context'

const state: { current: Partial<AuthState> } = { current: {} }
vi.mock('@/contexts/auth-context', () => ({ useAuth: () => state.current }))

const { RequireArea, RequireAuth } = await import('@/routes/guards')

const condo = { id: 'c1', name: 'Condomínio', slug: 'c', city: null, state: null }
const user = (role: 'ADMIN' | 'RECEPTIONIST' | 'RESIDENT', isSuperadmin = false) => ({
  profile: { id: 'u', full_name: 'X', email: null, phone: null, avatar_path: null, created_at: '', updated_at: '' },
  isSuperadmin,
  memberships: [{ id: 'm1', role, condominium: condo }],
})

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/entrar" element={<p>login</p>} />
        <Route path="/selecionar" element={<p>selecionar</p>} />
        <Route element={<RequireAuth />}>
          <Route element={<RequireArea area="admin" />}>
            <Route path="/admin" element={<p>area-admin</p>} />
          </Route>
          <Route element={<RequireArea area="reception" />}>
            <Route path="/portaria" element={<p>area-portaria</p>} />
          </Route>
          <Route element={<RequireArea area="resident" />}>
            <Route path="/morador" element={<p>area-morador</p>} />
          </Route>
        </Route>
      </Routes>
    </MemoryRouter>,
  )
}

describe('proteção de rotas', () => {
  beforeEach(() => {
    state.current = {}
  })

  it('sem sessão redireciona para o login', () => {
    state.current = { status: 'signed-out', user: null, active: null }
    renderAt('/portaria')
    expect(screen.getByText('login')).toBeInTheDocument()
  })

  it('morador não acessa a portaria', () => {
    const u = user('RESIDENT')
    state.current = { status: 'signed-in', user: u, active: u.memberships[0]! }
    renderAt('/portaria')
    expect(screen.getByText('area-morador')).toBeInTheDocument()
  })

  it('portaria não acessa a administração', () => {
    const u = user('RECEPTIONIST')
    state.current = { status: 'signed-in', user: u, active: u.memberships[0]! }
    renderAt('/admin')
    expect(screen.getByText('area-portaria')).toBeInTheDocument()
  })

  it('admin acessa a portaria', () => {
    const u = user('ADMIN')
    state.current = { status: 'signed-in', user: u, active: u.memberships[0]! }
    renderAt('/portaria')
    expect(screen.getByText('area-portaria')).toBeInTheDocument()
  })

  it('sem vínculo ativo pede seleção', () => {
    const u = user('ADMIN')
    state.current = { status: 'signed-in', user: u, active: null }
    renderAt('/portaria')
    expect(screen.getByText('selecionar')).toBeInTheDocument()
  })
})
