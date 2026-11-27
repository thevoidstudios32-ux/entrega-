import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Save } from 'lucide-react'
import type { z } from 'zod'
import { FormField } from '@/components/common/form-field'
import { PageHeader } from '@/components/common/page-header'
import { QueryView } from '@/components/common/states'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { useAuth } from '@/contexts/auth-context'
import { useApi } from '@/hooks/use-api'
import { useMutation } from '@/hooks/use-mutation'
import { useQuery } from '@/hooks/use-query'
import { settingsSchema } from '@/lib/validation'
import type { CondominiumSettings, Json } from '@/types/database'
import { NoCondominiumSelected } from './no-condominium'

const DEFAULTS: CondominiumSettings = {
  pickup_code_ttl_minutes: 4320,
  pickup_max_attempts: 5,
  retention_days_delivered: 365,
  retention_days_notifications: 180,
  email_notifications_enabled: false,
}

function toSettings(json: Json): CondominiumSettings {
  const parsed = settingsSchema.safeParse({ ...DEFAULTS, ...(json && typeof json === 'object' && !Array.isArray(json) ? json : {}) })
  return parsed.success ? parsed.data : DEFAULTS
}

export default function SettingsPage() {
  const condoId = useAuth().active?.condominium.id
  if (!condoId) return <NoCondominiumSelected />
  return <Settings condoId={condoId} />
}

function Settings({ condoId }: { condoId: string }) {
  const api = useApi()
  const query = useQuery(() => api.getCondominium(condoId), [condoId])
  const form = useForm<z.input<typeof settingsSchema>, unknown, z.output<typeof settingsSchema>>({
    resolver: zodResolver(settingsSchema),
    defaultValues: DEFAULTS,
  })
  useEffect(() => {
    if (query.data) form.reset(toSettings(query.data.settings))
  }, [query.data, form])
  const save = useMutation(async (v: CondominiumSettings) => api.updateCondominiumSettings(condoId, v), { success: 'Configurações salvas.' })
  const errors = form.formState.errors

  return (
    <>
      <PageHeader title="Configurações" description="Regras de retirada, notificações e retenção de dados deste condomínio." />
      <QueryView query={query}>
        {() => (
          <form noValidate onSubmit={form.handleSubmit((v) => void save.run(v))} className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Retirada</CardTitle>
                <CardDescription>QR Code e PIN são de uso único e expiram automaticamente.</CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-4">
                <FormField label="Validade do código (minutos)" error={errors.pickup_code_ttl_minutes?.message} hint="Entre 5 minutos e 14 dias (20160). Padrão: 3 dias.">
                  <Input type="number" inputMode="numeric" {...form.register('pickup_code_ttl_minutes')} />
                </FormField>
                <FormField label="Tentativas de PIN antes do bloqueio" error={errors.pickup_max_attempts?.message}>
                  <Input type="number" inputMode="numeric" {...form.register('pickup_max_attempts')} />
                </FormField>
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>Notificações</CardTitle>
                <CardDescription>Avisos dentro do sistema estão sempre ativos.</CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-3">
                <label className="flex items-start gap-3 text-sm">
                  <input type="checkbox" className="mt-0.5 size-4 accent-[var(--primary)]" {...form.register('email_notifications_enabled')} />
                  <span>
                    <span className="font-semibold">Enviar avisos por e-mail</span>
                    <span className="block text-muted-foreground">
                      Exige provedor de e-mail configurado na Edge Function <code>send-notifications</code>. Sem provedor, os avisos ficam pendentes e nada é enviado.
                    </span>
                  </span>
                </label>
              </CardContent>
            </Card>
            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle>Retenção de dados (LGPD)</CardTitle>
                <CardDescription>Após o prazo, dados pessoais de encomendas finalizadas são anonimizados e as fotos removidas.</CardDescription>
              </CardHeader>
              <CardContent className="grid gap-4 sm:grid-cols-2">
                <FormField label="Encomendas finalizadas (dias)" error={errors.retention_days_delivered?.message}>
                  <Input type="number" inputMode="numeric" {...form.register('retention_days_delivered')} />
                </FormField>
                <FormField label="Notificações (dias)" error={errors.retention_days_notifications?.message}>
                  <Input type="number" inputMode="numeric" {...form.register('retention_days_notifications')} />
                </FormField>
              </CardContent>
            </Card>
            <div className="lg:col-span-2">
              <Button type="submit" size="lg" disabled={save.pending}>
                <Save /> Salvar configurações
              </Button>
            </div>
          </form>
        )}
      </QueryView>
    </>
  )
}
