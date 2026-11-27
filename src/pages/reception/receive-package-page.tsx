import { useMemo, useState } from 'react'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Link } from 'react-router'
import { Camera, CheckCircle2, PackagePlus, RotateCcw, Search, UserRound, X } from 'lucide-react'
import { toast } from 'sonner'
import { FormField } from '@/components/common/form-field'
import { PageHeader } from '@/components/common/page-header'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { NativeSelect } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { useActiveCondominium } from '@/contexts/auth-context'
import { useApi } from '@/hooks/use-api'
import { useQuery } from '@/hooks/use-query'
import { cn } from '@/lib/utils'
import {
  CARRIER_SUGGESTIONS,
  receivePackageSchema,
  validatePhoto,
  type ReceivePackageData,
  type ReceivePackageInput,
} from '@/lib/validation'
import type { ResidentWithUnit } from '@/types/domain'
import { formatPackageNumber, unitLabel } from '@/utils/format'
import { compressImage } from '@/utils/image'

const EMPTY: ReceivePackageInput = {
  buildingId: '',
  unitId: '',
  recipientResidentId: null,
  recipientName: '',
  carrier: '',
  trackingCode: '',
  description: '',
  notes: '',
  storageLocationId: null,
}

function normalize(s: string) {
  return s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()
}

export default function ReceivePackagePage() {
  const api = useApi()
  const { condominium } = useActiveCondominium()
  const buildings = useQuery(() => api.listBuildings(condominium.id), [condominium.id])
  const units = useQuery(() => api.listUnits(condominium.id), [condominium.id])
  const residents = useQuery(() => api.listResidents(condominium.id), [condominium.id])
  const locations = useQuery(() => api.listStorageLocations(condominium.id), [condominium.id])

  const [search, setSearch] = useState('')
  const [photo, setPhoto] = useState<File | null>(null)
  const [photoPreview, setPhotoPreview] = useState<string | null>(null)
  const [photoError, setPhotoError] = useState<string | null>(null)
  const [lastSaved, setLastSaved] = useState<{ id: string; packageNumber: number } | null>(null)
  // Remonta o <input type=file> para limpá-lo (sem acessar refs durante o render).
  const [fileInputKey, setFileInputKey] = useState(0)

  const form = useForm<ReceivePackageInput, unknown, ReceivePackageData>({
    resolver: zodResolver(receivePackageSchema),
    defaultValues: EMPTY,
  })
  const { register, control, setValue, handleSubmit, reset, formState } = form
  const buildingId = useWatch({ control, name: 'buildingId' })
  const unitId = useWatch({ control, name: 'unitId' })
  const carrier = useWatch({ control, name: 'carrier' })

  const unitOptions = useMemo(() => (units.data ?? []).filter((u) => u.building_id === buildingId), [units.data, buildingId])
  const unitResidents = useMemo(() => (residents.data ?? []).filter((r) => r.unit_id === unitId), [residents.data, unitId])

  const matches = useMemo(() => {
    const term = normalize(search.trim())
    if (term.length < 2) return []
    return (residents.data ?? [])
      .filter((r) => normalize(r.full_name).includes(term) || normalize(r.unit?.identifier ?? '') === term)
      .slice(0, 6)
  }, [search, residents.data])

  function pickResident(r: ResidentWithUnit) {
    const unit = units.data?.find((u) => u.id === r.unit_id)
    if (!unit) return
    setValue('buildingId', unit.building_id, { shouldValidate: true })
    setValue('unitId', unit.id, { shouldValidate: true })
    setValue('recipientResidentId', r.id)
    setValue('recipientName', r.full_name, { shouldValidate: true })
    setSearch('')
  }

  async function onPhoto(file: File | undefined) {
    setPhotoError(null)
    if (!file) return
    const err = validatePhoto(file)
    if (err) {
      setPhotoError(err)
      return
    }
    const compressed = await compressImage(file)
    setPhoto(compressed)
    setPhotoPreview((old) => {
      if (old) URL.revokeObjectURL(old)
      return URL.createObjectURL(compressed)
    })
  }

  function clearPhoto() {
    setPhoto(null)
    setPhotoPreview((old) => {
      if (old) URL.revokeObjectURL(old)
      return null
    })
    setFileInputKey((k) => k + 1)
  }

  const onSubmit = handleSubmit(async (data) => {
    try {
      const saved = await api.receivePackage(condominium.id, data, photo)
      setLastSaved(saved)
      toast.success(`Encomenda ${formatPackageNumber(saved.packageNumber)} registrada.`, {
        description: 'Moradores da unidade com acesso ao entregaí foram notificados no app.',
      })
      reset(EMPTY)
      clearPhoto()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Não foi possível registrar a encomenda.')
    }
  })

  return (
    <>
      <PageHeader title="Receber encomenda" description="Registre em poucos toques. Campos com * são obrigatórios." />

      {lastSaved && (
        <div className="mb-5 flex flex-wrap items-center gap-3 rounded-xl border border-primary/30 bg-primary/5 px-4 py-3">
          <CheckCircle2 className="size-5 text-primary" aria-hidden />
          <p className="flex-1 text-sm font-semibold">
            Encomenda <span className="font-mono">{formatPackageNumber(lastSaved.packageNumber)}</span> registrada com sucesso.
          </p>
          <Button asChild variant="outline" size="sm">
            <Link to={`/portaria/encomendas/${lastSaved.id}`}>Ver detalhes</Link>
          </Button>
        </div>
      )}

      <form onSubmit={onSubmit} noValidate className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="flex flex-col gap-6">
          {/* 1. Destinatário */}
          <Card>
            <CardHeader>
              <CardTitle>1. Destinatário</CardTitle>
              <CardDescription>Busque pelo nome do morador ou pelo número da unidade.</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Ex.: Ana ou 101"
                  className="h-12 pl-9 text-base"
                  aria-label="Buscar morador"
                  autoComplete="off"
                />
                {matches.length > 0 && (
                  <ul className="absolute inset-x-0 top-full z-20 mt-1 overflow-hidden rounded-xl border bg-popover shadow-lg" role="listbox">
                    {matches.map((r) => (
                      <li key={r.id}>
                        <button
                          type="button"
                          role="option"
                          aria-selected={false}
                          onClick={() => pickResident(r)}
                          className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-muted"
                        >
                          <UserRound className="size-4 text-primary" aria-hidden />
                          <span className="flex-1 font-semibold">{r.full_name}</span>
                          <span className="text-sm text-muted-foreground">{unitLabel(r.unit?.building?.name, r.unit?.identifier)}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <FormField label="Bloco" error={formState.errors.buildingId?.message} required>
                  <NativeSelect
                    className="h-12 text-base"
                    {...register('buildingId', {
                      onChange: () => {
                        setValue('unitId', '')
                        setValue('recipientResidentId', null)
                      },
                    })}
                  >
                    <option value="">Selecione</option>
                    {buildings.data?.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </NativeSelect>
                </FormField>
                <FormField label="Unidade" error={formState.errors.unitId?.message} required>
                  <NativeSelect
                    className="h-12 text-base"
                    disabled={!buildingId}
                    {...register('unitId', { onChange: () => setValue('recipientResidentId', null) })}
                  >
                    <option value="">{buildingId ? 'Selecione' : 'Escolha o bloco'}</option>
                    {unitOptions.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.identifier}
                      </option>
                    ))}
                  </NativeSelect>
                </FormField>
              </div>

              {unitResidents.length > 0 && (
                <div className="flex flex-wrap gap-2" role="group" aria-label="Moradores da unidade">
                  {unitResidents.map((r) => (
                    <Controller
                      key={r.id}
                      control={control}
                      name="recipientResidentId"
                      render={({ field }) => (
                        <button
                          type="button"
                          aria-pressed={field.value === r.id}
                          onClick={() => {
                            field.onChange(r.id)
                            setValue('recipientName', r.full_name, { shouldValidate: true })
                          }}
                          className={cn(
                            'h-10 rounded-full border px-4 text-sm font-semibold',
                            field.value === r.id ? 'border-primary bg-primary text-primary-foreground' : 'bg-card hover:border-primary/40',
                          )}
                        >
                          {r.full_name}
                        </button>
                      )}
                    />
                  ))}
                </div>
              )}

              <FormField
                label="Nome do destinatário"
                error={formState.errors.recipientName?.message}
                hint="Como aparece na etiqueta. Pode ser diferente do morador cadastrado."
                required
              >
                <Input className="h-12 text-base" autoComplete="off" {...register('recipientName', { onChange: () => setValue('recipientResidentId', null) })} />
              </FormField>
            </CardContent>
          </Card>

          {/* 2. Encomenda */}
          <Card>
            <CardHeader>
              <CardTitle>2. Encomenda</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <div className="flex flex-col gap-2">
                <span className="text-sm font-semibold">
                  Transportadora<span className="ml-0.5 text-destructive" aria-hidden>*</span>
                </span>
                <div className="flex flex-wrap gap-2" role="group" aria-label="Transportadoras frequentes">
                  {CARRIER_SUGGESTIONS.filter((c) => c !== 'Outra').map((c) => (
                    <button
                      key={c}
                      type="button"
                      aria-pressed={carrier === c}
                      onClick={() => setValue('carrier', c, { shouldValidate: true })}
                      className={cn(
                        'h-10 rounded-full border px-4 text-sm font-semibold',
                        carrier === c ? 'border-primary bg-primary text-primary-foreground' : 'bg-card hover:border-primary/40',
                      )}
                    >
                      {c}
                    </button>
                  ))}
                </div>
                <FormField label="Outra transportadora" error={formState.errors.carrier?.message} className="mt-1">
                  <Input className="h-11" placeholder="Digite se não estiver na lista" {...register('carrier')} />
                </FormField>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <FormField label="Código de rastreio" error={formState.errors.trackingCode?.message ?? undefined}>
                  <Input className="h-11 font-mono" autoComplete="off" {...register('trackingCode')} />
                </FormField>
                <FormField label="Descrição" error={formState.errors.description?.message ?? undefined} hint="Ex.: caixa média, envelope, sacola">
                  <Input className="h-11" {...register('description')} />
                </FormField>
              </div>
              <FormField label="Observações" error={formState.errors.notes?.message ?? undefined}>
                <Textarea rows={2} placeholder="Ex.: caixa levemente amassada" {...register('notes')} />
              </FormField>
            </CardContent>
          </Card>
        </div>

        <div className="flex flex-col gap-6">
          {/* 3. Foto */}
          <Card>
            <CardHeader>
              <CardTitle>3. Fotografia</CardTitle>
              <CardDescription>Armazenada de forma privada.</CardDescription>
            </CardHeader>
            <CardContent>
              <input
                key={fileInputKey}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                capture="environment"
                className="sr-only"
                id="package-photo"
                onChange={(e) => void onPhoto(e.target.files?.[0])}
              />
              {photoPreview ? (
                <div className="relative">
                  <img src={photoPreview} alt="Pré-visualização da foto da encomenda" className="aspect-[4/3] w-full rounded-xl border object-cover" />
                  <Button type="button" size="icon" variant="secondary" className="absolute right-2 top-2" onClick={clearPhoto} aria-label="Remover foto">
                    <X />
                  </Button>
                </div>
              ) : (
                <label
                  htmlFor="package-photo"
                  className="flex aspect-[4/3] w-full cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed bg-muted/40 text-sm font-semibold text-muted-foreground hover:border-primary/50 hover:text-primary"
                >
                  <Camera className="size-8" aria-hidden />
                  Fotografar encomenda
                </label>
              )}
              {photoError && <p className="mt-2 text-xs font-semibold text-destructive">{photoError}</p>}
            </CardContent>
          </Card>

          {/* 4. Local */}
          <Card>
            <CardHeader>
              <CardTitle>4. Localização física</CardTitle>
              <CardDescription>Onde a encomenda foi guardada.</CardDescription>
            </CardHeader>
            <CardContent>
              <Controller
                control={control}
                name="storageLocationId"
                render={({ field }) => (
                  <FormField label="Local">
                    <NativeSelect className="h-12 text-base" value={field.value ?? ''} onChange={(e) => field.onChange(e.target.value || null)}>
                      <option value="">Ainda na recepção</option>
                      {locations.data
                        ?.filter((l) => l.active)
                        .map((l) => (
                          <option key={l.id} value={l.id}>
                            {l.code} · {l.name}
                          </option>
                        ))}
                    </NativeSelect>
                  </FormField>
                )}
              />
            </CardContent>
          </Card>

          <div className="sticky bottom-0 -mx-1 flex flex-col gap-2 rounded-t-xl bg-background/95 px-1 py-3 backdrop-blur">
            <Button type="submit" size="xl" disabled={formState.isSubmitting}>
              <PackagePlus /> {formState.isSubmitting ? 'Registrando…' : 'Confirmar recebimento'}
            </Button>
            <Button
              type="button"
              variant="ghost"
              onClick={() => {
                reset(EMPTY)
                clearPhoto()
              }}
            >
              <RotateCcw /> Limpar
            </Button>
          </div>
        </div>
      </form>
    </>
  )
}
