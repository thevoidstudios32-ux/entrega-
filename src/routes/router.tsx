import { lazy, type ComponentType, type LazyExoticComponent } from 'react'
import { createBrowserRouter, createMemoryRouter, type RouteObject } from 'react-router'
import { AdminLayout, ReceptionLayout, ResidentLayout } from '@/components/layout/area-layouts'
import { HomeRedirect, RequireArea, RequireAuth } from './guards'
import { FullSuspense, InnerSuspense } from './suspense'

/** Carregamento sob demanda por página (code splitting). */
function page<M>(loader: () => Promise<M>, pick: (m: M) => ComponentType): LazyExoticComponent<ComponentType> {
  return lazy(() => loader().then((m) => ({ default: pick(m) })))
}
const d = <M extends { default: ComponentType }>(m: M) => m.default

const LoginPage = page(() => import('@/pages/auth/login-page'), d)
const ForgotPasswordPage = page(() => import('@/pages/auth/forgot-password-page'), d)
const ResetPasswordPage = page(() => import('@/pages/auth/reset-password-page'), d)
const SelectMembershipPage = page(() => import('@/pages/auth/select-membership-page'), d)
const BrandPage = page(() => import('@/pages/public/brand-page'), d)
const NotFoundPage = page(() => import('@/pages/public/not-found-page'), d)

const AdminDashboardPage = page(() => import('@/pages/admin/admin-dashboard-page'), d)
const CondominiumsPage = page(() => import('@/pages/admin/condominiums-page'), d)
const BuildingsPage = page(() => import('@/pages/admin/structure-pages'), (m) => m.BuildingsPage)
const UnitsPage = page(() => import('@/pages/admin/structure-pages'), (m) => m.UnitsPage)
const StorageLocationsPage = page(() => import('@/pages/admin/structure-pages'), (m) => m.StorageLocationsPage)
const ResidentsPage = page(() => import('@/pages/admin/people-pages'), (m) => m.ResidentsPage)
const StaffPage = page(() => import('@/pages/admin/people-pages'), (m) => m.StaffPage)
const ReportsPage = page(() => import('@/pages/admin/reports-page'), d)
const SettingsPage = page(() => import('@/pages/admin/settings-page'), d)

const ReceptionDashboardPage = page(() => import('@/pages/reception/reception-dashboard-page'), d)
const ReceivePackagePage = page(() => import('@/pages/reception/receive-package-page'), d)
const PickupPage = page(() => import('@/pages/reception/pickup-page'), d)
const PendingPackagesPage = page(() => import('@/pages/reception/package-lists-pages'), (m) => m.PendingPackagesPage)
const SearchPackagesPage = page(() => import('@/pages/reception/package-lists-pages'), (m) => m.SearchPackagesPage)
const IncidentsPage = page(() => import('@/pages/reception/package-lists-pages'), (m) => m.IncidentsPage)
const ReceptionHistoryPage = page(() => import('@/pages/reception/package-lists-pages'), (m) => m.ReceptionHistoryPage)
const StaffPackageDetailPage = page(() => import('@/pages/packages/staff-package-detail-page'), d)
const AdminPackageDetailPage = page(() => import('@/pages/admin/admin-package-detail-page'), d)

const MyPackagesPage = page(() => import('@/pages/resident/my-packages-page'), d)
const ResidentPackageDetailPage = page(() => import('@/pages/resident/resident-package-detail-page'), d)
const AuthorizationsPage = page(() => import('@/pages/resident/authorizations-page'), d)
const ResidentHistoryPage = page(() => import('@/pages/resident/resident-history-page'), d)
const NotificationsPage = page(() => import('@/pages/resident/notifications-page'), d)

const routes: RouteObject[] = [
  {
    element: <FullSuspense />,
    children: [
      { path: '/', element: <HomeRedirect /> },
      { path: '/entrar', element: <LoginPage /> },
      { path: '/recuperar-senha', element: <ForgotPasswordPage /> },
      { path: '/redefinir-senha', element: <ResetPasswordPage /> },
      { path: '/marca', element: <BrandPage /> },
      {
        element: <RequireAuth />,
        children: [
          { path: '/selecionar', element: <SelectMembershipPage /> },
          {
            path: '/admin',
            element: <RequireArea area="admin" />,
            children: [
              {
                element: <AdminLayout />,
                children: [
                  {
                    element: <InnerSuspense />,
                    children: [
                      { index: true, element: <AdminDashboardPage /> },
                      { path: 'condominios', element: <CondominiumsPage /> },
                      { path: 'blocos', element: <BuildingsPage /> },
                      { path: 'unidades', element: <UnitsPage /> },
                      { path: 'moradores', element: <ResidentsPage /> },
                      { path: 'funcionarios', element: <StaffPage /> },
                      { path: 'locais', element: <StorageLocationsPage /> },
                      { path: 'relatorios', element: <ReportsPage /> },
                      { path: 'configuracoes', element: <SettingsPage /> },
                      { path: 'encomendas/:id', element: <AdminPackageDetailPage /> },
                    ],
                  },
                ],
              },
            ],
          },
          {
            path: '/portaria',
            element: <RequireArea area="reception" />,
            children: [
              {
                element: <ReceptionLayout />,
                children: [
                  {
                    element: <InnerSuspense />,
                    children: [
                      { index: true, element: <ReceptionDashboardPage /> },
                      { path: 'receber', element: <ReceivePackagePage /> },
                      { path: 'retirada', element: <PickupPage /> },
                      { path: 'pendentes', element: <PendingPackagesPage /> },
                      { path: 'buscar', element: <SearchPackagesPage /> },
                      { path: 'ocorrencias', element: <IncidentsPage /> },
                      { path: 'historico', element: <ReceptionHistoryPage /> },
                      { path: 'encomendas/:id', element: <StaffPackageDetailPage /> },
                    ],
                  },
                ],
              },
            ],
          },
          {
            path: '/morador',
            element: <RequireArea area="resident" />,
            children: [
              {
                element: <ResidentLayout />,
                children: [
                  {
                    element: <InnerSuspense />,
                    children: [
                      { index: true, element: <MyPackagesPage /> },
                      { path: 'encomendas/:id', element: <ResidentPackageDetailPage /> },
                      { path: 'autorizacoes', element: <AuthorizationsPage /> },
                      { path: 'historico', element: <ResidentHistoryPage /> },
                      { path: 'notificacoes', element: <NotificationsPage /> },
                    ],
                  },
                ],
              },
            ],
          },
        ],
      },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]

/**
 * VITE_MEMORY_ROUTER=true: navegação em memória (prévia publicada como página
 * estática, onde a URL do navegador não pode ser usada para rotas).
 */
export const router =
  import.meta.env.VITE_MEMORY_ROUTER === 'true' ? createMemoryRouter(routes, { initialEntries: ['/entrar'] }) : createBrowserRouter(routes)
