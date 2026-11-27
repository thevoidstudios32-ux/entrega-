import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Link, useNavigate } from 'react-router'
import { KeyRound } from 'lucide-react'
import type { z } from 'zod'
import { FormField } from '@/components/common/form-field'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useAuth } from '@/contexts/auth-context'
import { useApi } from '@/hooks/use-api'
import { resetPasswordSchema } from '@/lib/validation'
import { AuthLayout } from './auth-layout'

/** Destino do link de recuperação: o Supabase cria uma sessão temporária. */
export default function ResetPasswordPage() {
  const api = useApi()
  const { status } = useAuth()
  const navigate = useNavigate()
  const [error, setError] = useState<string | null>(null)
  const form = useForm<z.infer<typeof resetPasswordSchema>>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { password: '', confirm: '' },
  })

  const onSubmit = form.handleSubmit(async ({ password }) => {
    setError(null)
    try {
      await api.updatePassword(password)
      navigate('/', { replace: true })
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível alterar a senha.')
    }
  })

  return (
    <AuthLayout title="Criar nova senha" description="Use pelo menos 10 caracteres, com letras e números.">
      {status !== 'signed-in' && status !== 'loading' ? (
        <Alert variant="warning">
          <AlertDescription className="text-foreground">
            Link inválido ou expirado. <Link to="/recuperar-senha" className="font-bold text-primary underline">Solicite um novo link</Link>.
          </AlertDescription>
        </Alert>
      ) : (
        <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
          {error && (
            <Alert variant="destructive">
              <AlertDescription className="text-foreground">{error}</AlertDescription>
            </Alert>
          )}
          <FormField label="Nova senha" error={form.formState.errors.password?.message} required>
            <Input type="password" autoComplete="new-password" {...form.register('password')} />
          </FormField>
          <FormField label="Confirme a nova senha" error={form.formState.errors.confirm?.message} required>
            <Input type="password" autoComplete="new-password" {...form.register('confirm')} />
          </FormField>
          <Button type="submit" size="lg" disabled={form.formState.isSubmitting}>
            <KeyRound /> Salvar nova senha
          </Button>
        </form>
      )}
    </AuthLayout>
  )
}
