import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Info, Plus, UserCog, Users } from 'lucide-react'
import type { z } from 'zod'
import { DataTable } from '@/components/common/data-table'
import { FormDialog } from '@/components/common/form-dialog'
import { FormField } from '@/components/common/form-field'
import { PageHeader } from '@/components/common/page-header'
import { EmptyState, QueryView } from '@/components/common/states'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { NativeSelect } from '@/components/ui/select'
import { useAuth } from '@/contexts/auth-context'
import { useApi } from '@/hooks/use-api'
import { useMutation } from '@/hooks/use-mutation'
import { useQuery } from '@/hooks/use-query'
import { ROLE_LABEL } from '@/lib/roles'
import { residentSchema } from '@/lib/validation'
import type { ResidentRelationship } from '@/types/database'
import { unitLabel } from '@/utils/format'
import { NoCondominiumSelected } from './no-condominium'

const RELATIONSHIP: Record<ResidentRelationship, string> = {
  OWNER: 'Proprietário(a)',
  TENANT: 'Inquilino(a)',
  DEPENDENT: 'Dependente',
  OTHER: 'Outro',
}

function InvitePendingNotice({ who }: { who: string }) {
  return (
    <Alert variant="info" className="mb-5">
      <Info />
      <div>
        <AlertTitle>Convites de acesso: próxima etapa</AlertTitle>
        <AlertDescription>
          Criar contas de login para {who} exige uma Edge Function com a chave de serviço (convite por e-mail do Supabase Auth). Ela ainda não foi implementada.
          Por enquanto, contas e vínculos podem ser criados pelo painel do Supabase.
        </AlertDescription>
      </div>
    </Alert>
  )
}

// --------------------------------------------------------------- moradores
export function ResidentsPage() {
  const condoId = useAuth().active?.condominium.id
  if (!condoId) return <NoCondominiumSelected />
  return <Residents condoId={condoId} />
}

function Residents({ condoId }: { condoId: string }) {
  const api = useApi()
  const query = useQuery(() => api.listResidents(condoId), [condoId])
  const units = useQuery(() => api.listUnits(condoId), [condoId])
  const [open, setOpen] = useState(false)
  const form = useForm<z.input<typeof residentSchema>, unknown, z.output<typeof residentSchema>>({
    resolver: zodResolver(residentSchema),
    defaultValues: { unitId: '', fullName: '', email: '', phone: '', relationship: 'OWNER', documentLast4: '' },
  })
  const create = useMutation(async (v: z.output<typeof residentSchema>) => api.createResident(condoId, v), {
    success: 'Morador cadastrado.',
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
        title="Moradores"
        description="Pessoas vinculadas às unidades. Moradores sem conta também podem receber encomendas (retirada por PIN ou conferência manual)."
        actions={
          <Button onClick={() => setOpen(true)} disabled={!units.data?.length}>
            <Plus /> Novo morador
          </Button>
        }
      />
      <InvitePendingNotice who="moradores" />
      <QueryView query={query}>
        {(rows) =>
          rows.length ? (
            <DataTable
              rows={rows}
              rowKey={(r) => r.id}
              columns={[
                { header: 'Nome', cell: (r) => <span className="font-semibold">{r.full_name}</span> },
                { header: 'Unidade', cell: (r) => unitLabel(r.unit?.building?.name, r.unit?.identifier) },
                { header: 'Vínculo', cell: (r) => RELATIONSHIP[r.relationship] },
                {
                  header: 'Acesso ao app',
                  cell: (r) => <Badge variant={r.user_id ? 'default' : 'neutral'}>{r.user_id ? 'Com conta' : 'Sem conta'}</Badge>,
                },
              ]}
            />
          ) : (
            <EmptyState icon={Users} title="Nenhum morador cadastrado" />
          )
        }
      </QueryView>
      <FormDialog
        open={open}
        onOpenChange={setOpen}
        title="Novo morador"
        description="Coletamos apenas o necessário (LGPD). Do documento, guarde só os 4 últimos dígitos."
        submitting={create.pending}
        onSubmit={form.handleSubmit((v) => void create.run(v))}
      >
        <FormField label="Unidade" error={errors.unitId?.message} required>
          <NativeSelect {...form.register('unitId')}>
            <option value="">Selecione</option>
            {units.data?.map((u) => (
              <option key={u.id} value={u.id}>
                {unitLabel(u.building?.name, u.identifier)}
              </option>
            ))}
          </NativeSelect>
        </FormField>
        <FormField label="Nome completo" error={errors.fullName?.message} required>
          <Input {...form.register('fullName')} />
        </FormField>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="E-mail" error={errors.email?.message} hint="Para avisos por e-mail, se habilitados.">
            <Input type="email" {...form.register('email')} />
          </FormField>
          <FormField label="Telefone" error={errors.phone?.message}>
            <Input type="tel" {...form.register('phone')} />
          </FormField>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="Vínculo" error={errors.relationship?.message}>
            <NativeSelect {...form.register('relationship')}>
              {Object.entries(RELATIONSHIP).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </NativeSelect>
          </FormField>
          <FormField label="Documento (4 últimos)" error={errors.documentLast4?.message}>
            <Input maxLength={4} {...form.register('documentLast4')} />
          </FormField>
        </div>
      </FormDialog>
    </>
  )
}

// ----------------------------------------------------------- funcionários
export function StaffPage() {
  const condoId = useAuth().active?.condominium.id
  const api = useApi()
  const query = useQuery(() => (condoId ? api.listStaff(condoId) : Promise.resolve([])), [condoId])
  if (!condoId) return <NoCondominiumSelected />
  return (
    <>
      <PageHeader title="Funcionários" description="Administradores e equipe da portaria com acesso ao condomínio." />
      <InvitePendingNotice who="funcionários" />
      <QueryView query={query}>
        {(rows) =>
          rows.length ? (
            <DataTable
              rows={rows}
              rowKey={(r) => r.membership_id}
              columns={[
                { header: 'Nome', cell: (r) => <span className="font-semibold">{r.full_name}</span> },
                { header: 'E-mail', cell: (r) => r.email ?? '—' },
                { header: 'Perfil', cell: (r) => <Badge variant={r.role === 'ADMIN' ? 'accent' : 'info'}>{ROLE_LABEL[r.role]}</Badge> },
                { header: 'Situação', cell: (r) => (r.status === 'ACTIVE' ? 'Ativo' : r.status === 'INVITED' ? 'Convidado' : 'Desativado') },
              ]}
            />
          ) : (
            <EmptyState icon={UserCog} title="Nenhum funcionário" />
          )
        }
      </QueryView>
    </>
  )
}
