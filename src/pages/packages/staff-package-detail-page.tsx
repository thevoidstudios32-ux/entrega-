import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { ArrowLeft, KeyRound, MapPin, MessageSquarePlus, Printer, ScanLine, TriangleAlert, Undo2 } from 'lucide-react'
import { PageHeader } from '@/components/common/page-header'
import { EmptyState, QueryView } from '@/components/common/states'
import { PackageSummary } from '@/components/packages/package-summary'
import { PickupCodeDisplay } from '@/components/packages/pickup-code-display'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { NativeSelect } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { useActiveCondominium } from '@/contexts/auth-context'
import { useApi } from '@/hooks/use-api'
import { useMutation } from '@/hooks/use-mutation'
import { useQuery } from '@/hooks/use-query'
import { canTransition, isOpenStatus } from '@/lib/package-status'
import type { PackageStatus } from '@/types/database'
import type { IssuedPickupCode, PackageDetails } from '@/types/domain'
import { formatDateTime, formatPackageNumber } from '@/utils/format'

type DialogKind = 'INCIDENT' | 'RETURNED' | 'PIN' | null

function Actions({ pkg, onChanged, backTo }: { pkg: PackageDetails; onChanged: () => void; backTo: string }) {
  const api = useApi()
  const { condominium } = useActiveCondominium()
  const locations = useQuery(() => api.listStorageLocations(condominium.id), [condominium.id])
  const [locationId, setLocationId] = useState(pkg.storage_location_id ?? '')
  const [dialog, setDialog] = useState<DialogKind>(null)
  const [note, setNote] = useState('')
  const [authorizedName, setAuthorizedName] = useState('')
  const [issued, setIssued] = useState<IssuedPickupCode | null>(null)
  const [noteText, setNoteText] = useState('')

  const saveLocation = useMutation(
    async () => {
      if (!locationId) return
      if (pkg.status === 'STORED') await api.updatePackageLocation(pkg.id, locationId)
      else await api.changePackageStatus(pkg.id, 'STORED', { storageLocationId: locationId })
    },
    { success: 'Localização atualizada.', onSuccess: onChanged },
  )
  const transition = useMutation(
    async (to: PackageStatus) => api.changePackageStatus(pkg.id, to, { note: note.trim() || null }),
    {
      success: 'Status atualizado.',
      onSuccess: () => {
        setDialog(null)
        setNote('')
        onChanged()
      },
    },
  )
  const issue = useMutation(async () => setIssued(await api.createPickupCode(pkg.id, authorizedName.trim() || null)), { onSuccess: onChanged })
  const addNote = useMutation(async () => api.addPackageNote(condominium.id, pkg.id, noteText.trim()), {
    success: 'Observação registrada no histórico.',
    onSuccess: () => {
      setNoteText('')
      onChanged()
    },
  })

  const open = isOpenStatus(pkg.status)

  return (
    <>
      {open && (
        <Card>
          <CardHeader>
            <CardTitle>Ações da portaria</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-5">
            {pkg.status !== 'INCIDENT' && (
              <div className="grid gap-2 sm:grid-cols-2">
                <Button asChild size="lg">
                  <Link to={`/portaria/retirada?pacote=${pkg.id}`}>
                    <ScanLine /> Registrar retirada
                  </Link>
                </Button>
                <Button size="lg" variant="outline" onClick={() => setDialog('PIN')}>
                  <KeyRound /> Gerar PIN (sem smartphone)
                </Button>
              </div>
            )}
            {pkg.activeAuthorization && (
              <p className="rounded-lg bg-secondary px-3 py-2 text-sm">
                Há um código de retirada ativo até <strong>{formatDateTime(pkg.activeAuthorization.expires_at)}</strong>
                {pkg.activeAuthorization.authorized_name ? ` (autorizado: ${pkg.activeAuthorization.authorized_name})` : ''}.
              </p>
            )}

            <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
              <label className="flex flex-1 flex-col gap-1.5 text-sm font-semibold">
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="size-4 text-primary" aria-hidden /> Localização física
                </span>
                <NativeSelect value={locationId} onChange={(e) => setLocationId(e.target.value)} className="h-11">
                  <option value="">Selecione o local</option>
                  {locations.data?.filter((l) => l.active).map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.code} · {l.name}
                    </option>
                  ))}
                </NativeSelect>
              </label>
              <Button
                size="lg"
                variant="secondary"
                disabled={!locationId || locationId === pkg.storage_location_id || saveLocation.pending}
                onClick={() => void saveLocation.run()}
              >
                {pkg.status === 'INCIDENT' ? 'Resolver e armazenar' : 'Salvar local'}
              </Button>
            </div>

            <div className="flex flex-wrap gap-2 border-t pt-4">
              {canTransition(pkg.status, 'INCIDENT') && (
                <Button variant="outline" onClick={() => setDialog('INCIDENT')}>
                  <TriangleAlert className="text-destructive" /> Registrar ocorrência
                </Button>
              )}
              {canTransition(pkg.status, 'RETURNED') && (
                <Button variant="outline" onClick={() => setDialog('RETURNED')}>
                  <Undo2 /> Devolver ao remetente
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Adicionar observação ao histórico</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-2 sm:flex-row">
          <Input value={noteText} onChange={(e) => setNoteText(e.target.value)} maxLength={500} placeholder="Ex.: morador avisado por interfone" className="h-11" />
          <Button disabled={noteText.trim().length < 2 || addNote.pending} onClick={() => void addNote.run()} size="lg" variant="secondary">
            <MessageSquarePlus /> Registrar
          </Button>
        </CardContent>
      </Card>

      <Button asChild variant="ghost" className="self-start">
        <Link to={backTo}>
          <ArrowLeft /> Voltar
        </Link>
      </Button>

      <Dialog open={dialog === 'INCIDENT' || dialog === 'RETURNED'} onOpenChange={(o) => !o && setDialog(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{dialog === 'INCIDENT' ? 'Registrar ocorrência' : 'Devolver ao remetente'}</DialogTitle>
            <DialogDescription>
              {dialog === 'INCIDENT'
                ? 'Descreva o problema (avaria, violação, extravio). Códigos de retirada ativos serão cancelados e o morador será avisado.'
                : 'A encomenda será finalizada como devolvida. Esta ação não pode ser desfeita.'}
            </DialogDescription>
          </DialogHeader>
          <Textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} rows={3} placeholder="Descrição" aria-label="Descrição" />
          <DialogFooter>
            <Button variant="ghost" onClick={() => setDialog(null)}>
              Cancelar
            </Button>
            <Button
              variant={dialog === 'INCIDENT' ? 'destructive' : 'default'}
              disabled={note.trim().length < 5 || transition.pending}
              onClick={() => dialog && void transition.run(dialog === 'INCIDENT' ? 'INCIDENT' : 'RETURNED')}
            >
              Confirmar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={dialog === 'PIN'}
        onOpenChange={(o) => {
          if (!o) {
            setDialog(null)
            setIssued(null)
            setAuthorizedName('')
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Código de retirada · {formatPackageNumber(pkg.package_number)}</DialogTitle>
            <DialogDescription>
              Para moradores sem smartphone: gere o código, entregue o PIN impresso ou informe-o pessoalmente ao morador. Um código anterior será cancelado.
            </DialogDescription>
          </DialogHeader>
          {issued ? (
            <>
              <div className="print-area">
                <PickupCodeDisplay code={issued} />
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => window.print()}>
                  <Printer /> Imprimir
                </Button>
              </DialogFooter>
            </>
          ) : (
            <>
              <label className="flex flex-col gap-1.5 text-sm font-semibold">
                Pessoa autorizada (opcional)
                <Input value={authorizedName} onChange={(e) => setAuthorizedName(e.target.value)} placeholder="Deixe em branco se for o próprio morador" />
              </label>
              <DialogFooter>
                <Button disabled={issue.pending} onClick={() => void issue.run()}>
                  <KeyRound /> Gerar código
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  )
}

/** Detalhes da encomenda para portaria/administração. */
export default function StaffPackageDetailPage({ backTo = '/portaria/pendentes' }: { backTo?: string }) {
  const { id = '' } = useParams()
  const api = useApi()
  const query = useQuery(() => api.getPackage(id), [id])
  return (
    <>
      <PageHeader title="Detalhes da encomenda" />
      <QueryView query={query}>
        {(pkg) =>
          pkg ? (
            <PackageSummary pkg={pkg} actions={<Actions pkg={pkg} onChanged={query.reload} backTo={backTo} />} />
          ) : (
            <EmptyState title="Encomenda não encontrada" description="Ela não existe ou você não tem acesso a ela." />
          )
        }
      </QueryView>
    </>
  )
}
