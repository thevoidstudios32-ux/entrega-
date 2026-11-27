import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Link, Navigate, useLocation, useNavigate } from 'react-router'
import { Building2, Eye, EyeOff, Home, LogIn, ShieldCheck } from 'lucide-react'
import { FormField } from '@/components/common/form-field'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Separator } from '@/components/ui/separator'
import { useAuth } from '@/contexts/auth-context'
import { useApi } from '@/hooks/use-api'
import { loginSchema, type LoginInput } from '@/lib/validation'
import { enterPreview } from '@/services/preview-api'
import type { MembershipRole } from '@/types/database'
import { AuthLayout } from './auth-layout'

const MAX_LOCAL_ATTEMPTS = 5
const LOCAL_COOLDOWN_MS = 60_000

const PREVIEW_ROLES: { role: MembershipRole; label: string; icon: typeof Home }[] = [
  { role: 'ADMIN', label: 'Administração', icon: ShieldCheck },
  { role: 'RECEPTIONIST', label: 'Portaria', icon: Building2 },
  { role: 'RESIDENT', label: 'Morador', icon: Home },
]

export default function LoginPage() {
  const api = useApi()
  const { status } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [showPassword, setShowPassword] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [failures, setFailures] = useState(0)
  const [locked, setLocked] = useState(false)
  const form = useForm<LoginInput>({ resolver: zodResolver(loginSchema), defaultValues: { email: '', password: '' } })

  if (status === 'signed-in') {
    const from = (location.state as { from?: string } | null)?.from
    return <Navigate to={from && from !== '/entrar' ? from : '/'} replace />
  }

  const onSubmit = form.handleSubmit(async (values) => {
    // Proteção complementar no cliente; o limite real é aplicado pelo Supabase Auth.
    if (locked) {
      setFormError('Muitas tentativas. Aguarde 1 minuto antes de tentar novamente.')
      return
    }
    setFormError(null)
    try {
      await api.signIn(values.email, values.password)
      setFailures(0)
      navigate('/', { replace: true })
    } catch (e) {
      const next = failures + 1
      setFailures(next)
      if (next >= MAX_LOCAL_ATTEMPTS) {
        setLocked(true)
        setFailures(0)
        setTimeout(() => setLocked(false), LOCAL_COOLDOWN_MS)
      }
      setFormError(e instanceof Error ? e.message : 'Não foi possível entrar.')
    }
  })

  return (
    <AuthLayout title="Entrar" description="Acesse com o e-mail e a senha cadastrados pelo seu condomínio.">
      {api.mode === 'preview' ? (
        <div className="flex flex-col gap-4">
          <Alert variant="warning">
            <ShieldCheck />
            <div>
              <AlertTitle>Supabase não configurado</AlertTitle>
              <AlertDescription>
                Você pode explorar a interface no <strong>modo prévia</strong>, com dados fictícios e sem salvar nada.
              </AlertDescription>
            </div>
          </Alert>
          <p className="text-sm font-bold">Explorar a prévia como:</p>
          <div className="grid gap-2">
            {PREVIEW_ROLES.map(({ role, label, icon: Icon }) => (
              <Button key={role} variant="outline" size="lg" className="justify-start" onClick={() => enterPreview(role)}>
                <Icon className="text-primary" /> {label}
              </Button>
            ))}
          </div>
        </div>
      ) : (
        <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
          {formError && (
            <Alert variant="destructive">
              <AlertDescription className="text-foreground">{formError}</AlertDescription>
            </Alert>
          )}
          <FormField label="E-mail" error={form.formState.errors.email?.message} required>
            <Input type="email" autoComplete="email" inputMode="email" placeholder="voce@exemplo.com" {...form.register('email')} />
          </FormField>
          <FormField label="Senha" error={form.formState.errors.password?.message} required>
            <div className="relative">
              <Input type={showPassword ? 'text' : 'password'} autoComplete="current-password" className="pr-11" {...form.register('password')} />
              <button
                type="button"
                className="absolute right-1 top-1/2 flex size-8 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground hover:text-foreground"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
              >
                {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              </button>
            </div>
          </FormField>
          <div className="flex justify-end">
            <Link to="/recuperar-senha" className="text-sm font-semibold text-primary hover:underline">
              Esqueci minha senha
            </Link>
          </div>
          <Button type="submit" size="lg" disabled={form.formState.isSubmitting}>
            <LogIn /> {form.formState.isSubmitting ? 'Entrando…' : 'Entrar'}
          </Button>
          <Separator className="my-2" />
          <p className="text-center text-xs text-muted-foreground">
            O acesso é criado pela administração do seu condomínio. Ao entrar, você concorda com o tratamento dos seus dados conforme a LGPD.
          </p>
        </form>
      )}
    </AuthLayout>
  )
}
