import { RouterProvider } from 'react-router/dom'
import { Toaster } from 'sonner'
import { AuthProvider } from '@/contexts/auth-context'
import SetupRequiredPage from '@/pages/public/setup-required-page'
import { router } from '@/routes/router'
import { api } from '@/services'

export function App() {
  if (!api) return <SetupRequiredPage />
  return (
    <AuthProvider>
      <RouterProvider router={router} />
      <Toaster position="top-center" richColors closeButton toastOptions={{ style: { fontFamily: 'inherit' } }} />
    </AuthProvider>
  )
}
