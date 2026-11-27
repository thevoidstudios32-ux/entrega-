import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Building, DoorOpen, Plus, Warehouse } from 'lucide-react'
import type { z } from 'zod'
import { DataTable } from '@/components/common/data-table'
import { FormDialog } from '@/components/common/form-dialog'
import { FormField } from '@/components/common/form-field'
import { PageHeader } from '@/components/common/page-header'
import { EmptyState, QueryView } from '@/components/common/states'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { NativeSelect } from '@/components/ui/select'
import { useAuth } from '@/contexts/auth-context'
import { useApi } from '@/hooks/use-api'
import { useMutation } from '@/hooks/use-mutation'
import { useQuery } from '@/hooks/use-query'
import { buildingSchema, storageLocationSchema, unitSchema } from '@/lib/validation'
import { NoCondominiumSelected } from './no-condominium'

function useCondoId(): string | null {
  return useAuth().active?.condominium.id ?? null
}

// ------------------------------------------------------------------ blocos
export function BuildingsPage() {
  const condoId = useCondoId()
  if (!condoId) return <NoCondominiumSelected />
  return <Buildings condoId={condoId} />
}

function Buildings({ condoId }: { condoId: string }) {
  const api = useApi()
  const query = useQuery(() => api.listBuildings(condoId), [condoId])
  const [open, setOpen] = useState(false)
  const form = useForm<z.input<typeof buildingSchema>, unknown, z.output<typeof buildingSchema>>({
    resolver: zodResolver(buildingSchema),
    defaultValues: { name: '', code: '' },
  })
  const create = useMutation(async (v: z.output<typeof buildingSchema>) => api.createBuilding(condoId, v), {
    success: 'Bloco cadastrado.',
    onSuccess: () => {
      setOpen(false)
      form.reset()
      query.reload()
    },
  })

  return (
    <>
      <PageHeader
        title="Blocos"
        description="Torres, blocos ou alas do condomínio."
        actions={
          <Button onClick={() => setOpen(true)}>
            <Plus /> Novo bloco
          </Button>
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
                { header: 'Código', cell: (r) => r.code ?? '—' },
              ]}
            />
          ) : (
            <EmptyState icon={Building} title="Nenhum bloco cadastrado" />
          )
        }
      </QueryView>
      <FormDialog open={open} onOpenChange={setOpen} title="Novo bloco" submitting={create.pending} onSubmit={form.handleSubmit((v) => void create.run(v))}>
        <FormField label="Nome" error={form.formState.errors.name?.message} required>
          <Input placeholder="Ex.: Bloco A" {...form.register('name')} />
        </FormField>
        <FormField label="Código curto" error={form.formState.errors.code?.message}>
          <Input placeholder="Ex.: A" {...form.register('code')} />
        </FormField>
      </FormDialog>
    </>
  )
}

// ---------------------------------------------------------------- unidades
export function UnitsPage() {
  const condoId = useCondoId()
  if (!condoId) return <NoCondominiumSelected />
  return <Units condoId={condoId} />
}

function Units({ condoId }: { condoId: string }) {
  const api = useApi()
  const query = useQuery(() => api.listUnits(condoId), [condoId])
  const buildings = useQuery(() => api.listBuildings(condoId), [condoId])
  const [open, setOpen] = useState(false)
  const form = useForm<z.input<typeof unitSchema>, unknown, z.output<typeof unitSchema>>({
    resolver: zodResolver(unitSchema),
    defaultValues: { buildingId: '', identifier: '', floor: '' },
  })
  const create = useMutation(async (v: z.output<typeof unitSchema>) => api.createUnit(condoId, { ...v, floor: v.floor ?? null }), {
    success: 'Unidade cadastrada.',
    onSuccess: () => {
      setOpen(false)
      form.reset()
      query.reload()
    },
  })

  return (
    <>
      <PageHeader
        title="Unidades"
        description="Apartamentos, casas ou salas."
        actions={
          <Button onClick={() => setOpen(true)} disabled={!buildings.data?.length}>
            <Plus /> Nova unidade
          </Button>
        }
      />
      <QueryView query={query}>
        {(rows) =>
          rows.length ? (
            <DataTable
              rows={rows}
              rowKey={(r) => r.id}
              columns={[
                { header: 'Bloco', cell: (r) => r.building?.name ?? '—' },
                { header: 'Unidade', cell: (r) => <span className="font-semibold">{r.identifier}</span> },
                { header: 'Andar', cell: (r) => r.floor ?? '—' },
              ]}
            />
          ) : (
            <EmptyState icon={DoorOpen} title="Nenhuma unidade cadastrada" description={!buildings.data?.length ? 'Cadastre um bloco primeiro.' : undefined} />
          )
        }
      </QueryView>
      <FormDialog open={open} onOpenChange={setOpen} title="Nova unidade" submitting={create.pending} onSubmit={form.handleSubmit((v) => void create.run(v))}>
        <FormField label="Bloco" error={form.formState.errors.buildingId?.message} required>
          <NativeSelect {...form.register('buildingId')}>
            <option value="">Selecione</option>
            {buildings.data?.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </NativeSelect>
        </FormField>
        <FormField label="Identificação" error={form.formState.errors.identifier?.message} required>
          <Input placeholder="Ex.: 101" {...form.register('identifier')} />
        </FormField>
        <FormField label="Andar" error={form.formState.errors.floor?.message}>
          <Input type="number" inputMode="numeric" {...form.register('floor')} />
        </FormField>
      </FormDialog>
    </>
  )
}

// ---------------------------------------------------- locais de armazenamento
export function StorageLocationsPage() {
  const condoId = useCondoId()
  if (!condoId) return <NoCondominiumSelected />
  return <Locations condoId={condoId} />
}

function Locations({ condoId }: { condoId: string }) {
  const api = useApi()
  const query = useQuery(() => api.listStorageLocations(condoId), [condoId])
  const [open, setOpen] = useState(false)
  const form = useForm<z.input<typeof storageLocationSchema>, unknown, z.output<typeof storageLocationSchema>>({
    resolver: zodResolver(storageLocationSchema),
    defaultValues: { code: '', name: '', description: '' },
  })
  const create = useMutation(async (v: z.output<typeof storageLocationSchema>) => api.createStorageLocation(condoId, v), {
    success: 'Local cadastrado.',
    onSuccess: () => {
      setOpen(false)
      form.reset()
      query.reload()
    },
  })

  return (
    <>
      <PageHeader
        title="Locais de armazenamento"
        description="Prateleiras, armários e áreas onde as encomendas ficam guardadas."
        actions={
          <Button onClick={() => setOpen(true)}>
            <Plus /> Novo local
          </Button>
        }
      />
      <QueryView query={query}>
        {(rows) =>
          rows.length ? (
            <DataTable
              rows={rows}
              rowKey={(r) => r.id}
              columns={[
                { header: 'Código', cell: (r) => <span className="font-mono font-bold">{r.code}</span> },
                { header: 'Nome', cell: (r) => r.name },
                { header: 'Descrição', cell: (r) => r.description ?? '—' },
                { header: 'Situação', cell: (r) => <Badge variant={r.active ? 'default' : 'neutral'}>{r.active ? 'Ativo' : 'Inativo'}</Badge> },
              ]}
            />
          ) : (
            <EmptyState icon={Warehouse} title="Nenhum local cadastrado" />
          )
        }
      </QueryView>
      <FormDialog open={open} onOpenChange={setOpen} title="Novo local" submitting={create.pending} onSubmit={form.handleSubmit((v) => void create.run(v))}>
        <div className="grid gap-4 sm:grid-cols-[120px_1fr]">
          <FormField label="Código" error={form.formState.errors.code?.message} required>
            <Input placeholder="P1" {...form.register('code')} />
          </FormField>
          <FormField label="Nome" error={form.formState.errors.name?.message} required>
            <Input placeholder="Prateleira 1" {...form.register('name')} />
          </FormField>
        </div>
        <FormField label="Descrição" error={form.formState.errors.description?.message}>
          <Input {...form.register('description')} />
        </FormField>
      </FormDialog>
    </>
  )
}
