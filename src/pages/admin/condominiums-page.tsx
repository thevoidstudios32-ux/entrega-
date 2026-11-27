import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Building2, Plus } from 'lucide-react'
import type { z } from 'zod'
import { DataTable } from '@/components/common/data-table'
import { FormDialog } from '@/components/common/form-dialog'
import { FormField } from '@/components/common/form-field'
import { PageHeader } from '@/components/common/page-header'
import { EmptyState, QueryView } from '@/components/common/states'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useAuth } from '@/contexts/auth-context'
import { useApi } from '@/hooks/use-api'
import { useMutation } from '@/hooks/use-mutation'
import { useQuery } from '@/hooks/use-query'
import { condominiumSchema, slugify } from '@/lib/validation'
import type { CondominiumStatus } from '@/types/database'
import { formatDateTime } from '@/utils/format'

const STATUS: Record<CondominiumStatus, { label: string; variant: 'default' | 'warning' | 'neutral' }> = {
  ACTIVE: { label: 'Ativo', variant: 'default' },
  SUSPENDED: { label: 'Suspenso', variant: 'warning' },
  ARCHIVED: { label: 'Arquivado', variant: 'neutral' },
}

/** SUPERADMIN vê e cria condomínios; ADMIN vê o(s) condomínio(s) em que atua. */
export default function CondominiumsPage() {
  const api = useApi()
  const { user } = useAuth()
  const isSuperadmin = Boolean(user?.isSuperadmin)
  const query = useQuery(() => api.listCondominiums(), [])
  const [open, setOpen] = useState(false)
  const form = useForm<z.input<typeof condominiumSchema>, unknown, z.output<typeof condominiumSchema>>({
    resolver: zodResolver(condominiumSchema),
    defaultValues: { name: '', slug: '', city: '', state: '' },
  })
  const create = useMutation(async (v: z.output<typeof condominiumSchema>) => api.createCondominium(v), {
    success: 'Condomínio criado.',
    onSuccess: () => {
      setOpen(false)
      form.reset()
      query.reload()
    },
  })
  const errors = form.formState.errors

  return (
    <>
      <PageHeader
        title="Condomínios"
        description={isSuperadmin ? 'Todos os condomínios da plataforma.' : 'Condomínios em que você atua.'}
        actions={
          isSuperadmin && (
            <Button onClick={() => setOpen(true)}>
              <Plus /> Novo condomínio
            </Button>
          )
        }
      />
      <QueryView query={query}>
        {(rows) =>
          rows.length ? (
            <DataTable
              rows={rows}
              rowKey={(r) => r.id}
              columns={[
                { header: 'Nome', cell: (r) => <span className="font-semibold">{r.name}</span> },
                { header: 'Cidade', cell: (r) => [r.city, r.state].filter(Boolean).join(' / ') || '—' },
                { header: 'Situação', cell: (r) => <Badge variant={STATUS[r.status].variant}>{STATUS[r.status].label}</Badge> },
                { header: 'Criado em', cell: (r) => formatDateTime(r.created_at), className: 'hidden md:table-cell' },
              ]}
            />
          ) : (
            <EmptyState icon={Building2} title="Nenhum condomínio" />
          )
        }
      </QueryView>
      <FormDialog
        open={open}
        onOpenChange={setOpen}
        title="Novo condomínio"
        description="Após criar, vincule um administrador (Supabase Auth + memberships)."
        submitting={create.pending}
        onSubmit={form.handleSubmit((v) => void create.run(v))}
      >
        <FormField label="Nome" error={errors.name?.message} required>
          <Input
            {...form.register('name', {
              onChange: (e: React.ChangeEvent<HTMLInputElement>) => form.setValue('slug', slugify(e.target.value)),
            })}
          />
        </FormField>
        <FormField label="Identificador (slug)" error={errors.slug?.message} required>
          <Input className="font-mono" {...form.register('slug')} />
        </FormField>
        <div className="grid gap-4 sm:grid-cols-[1fr_90px]">
          <FormField label="Cidade" error={errors.city?.message}>
            <Input {...form.register('city')} />
          </FormField>
          <FormField label="UF" error={errors.state?.message}>
            <Input maxLength={2} {...form.register('state')} />
          </FormField>
        </div>
      </FormDialog>
    </>
  )
}
