import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Link } from 'react-router'
import { ArrowLeft, MailCheck, Send } from 'lucide-react'
import type { z } from 'zod'
import { FormField } from '@/components/common/form-field'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useApi } from '@/hooks/use-api'
import { forgotPasswordSchema } from '@/lib/validation'
import { AuthLayout } from './auth-layout'

export default function ForgotPasswordPage() {
  const api = useApi()
  const [sent, setSent] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const form = useForm<z.infer<typeof forgotPasswordSchema>>({ resolver: zodResolver(forgotPasswordSchema), defaultValues: { email: '' } })

  const onSubmit = form.handleSubmit(async ({ email }) => {
    setError(null)
    try {
      await api.requestPasswordReset(email, `${window.location.origin}/redefinir-senha`)
      setSent(true)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível enviar.')
    }
  })

  return (
    <AuthLayout title="Recuperar senha" description="Enviaremos um link para você criar uma nova senha.">
      {sent ? (
        <Alert variant="success">
          <MailCheck />
          <div>
            <AlertTitle>Verifique seu e-mail</AlertTitle>
            <AlertDescription>
              Se o endereço estiver cadastrado, você receberá um link em instantes. Por segurança, não confirmamos se o e-mail existe.
            </AlertDescription>
          </div>
        </Alert>
      ) : (
        <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
          {error && (
            <Alert variant="destructive">
              <AlertDescription className="text-foreground">{error}</AlertDescription>
            </Alert>
          )}
          <FormField label="E-mail" error={form.formState.errors.email?.message} required>
            <Input type="email" autoComplete="email" {...form.register('email')} />
          </FormField>
          <Button type="submit" size="lg" disabled={form.formState.isSubmitting}>
            <Send /> Enviar link
          </Button>
        </form>
      )}
      <Link to="/entrar" className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline">
        <ArrowLeft className="size-4" /> Voltar para o login
      </Link>
    </AuthLayout>
  )
}
