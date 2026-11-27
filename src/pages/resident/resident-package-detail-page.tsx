import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { ArrowLeft, Ban, QrCode, UserPlus } from 'lucide-react'
import { PageHeader } from '@/components/common/page-header'
import { EmptyState, QueryView } from '@/components/common/states'
import { PackageSummary } from '@/components/packages/package-summary'
import { PickupCodeDisplay } from '@/components/packages/pickup-code-display'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { useApi } from '@/hooks/use-api'
import { useMutation } from '@/hooks/use-mutation'
import { useQuery } from '@/hooks/use-query'
import type { IssuedPickupCode, PackageDetails } from '@/types/domain'
import { formatDateTime } from '@/utils/format'

function PickupCard({ pkg, onChanged }: { pkg: PackageDetails; onChanged: () => void }) {
  const api = useApi()
  const [issued, setIssued] = useState<IssuedPickupCode | null>(null)
  const [thirdParty, setThirdParty] = useState(false)
  const [name, setName] = useState('')
  const issue = useMutation(async () => setIssued(await api.createPickupCode(pkg.id, thirdParty ? name.trim() : null)), { onSuccess: onChanged })
  const revoke = useMutation(async (id: string) => api.revokePickupCode(id), { success: 'Código cancelado.', onSuccess: onChanged })

  if (pkg.status !== 'RECEIVED' && pkg.status !== 'STORED') return null

  return (
    <Card>
      <CardHeader>
        <CardTitle>Retirar na portaria</CardTitle>
        <CardDescription>Gere um QR Code (ou use o PIN) e apresente na portaria. O código é de uso único e expira.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {issued ? (
          <PickupCodeDisplay code={issued} />
        ) : (
          <>
            {pkg.activeAuthorization && (
              <div className="flex flex-col gap-2 rounded-lg bg-secondary px-3 py-3 text-sm sm:flex-row sm:items-center sm:justify-between">
                <span>
                  Já existe um código ativo até <strong>{formatDateTime(pkg.activeAuthorization.expires_at)}</strong>
                  {pkg.activeAuthorization.authorized_name ? ` para ${pkg.activeAuthorization.authorized_name}` : ''}. Gerar outro cancela o anterior.
                </span>
                <Button variant="outline" size="sm" disabled={revoke.pending} onClick={() => void revoke.run(pkg.activeAuthorization!.id)}>
                  <Ban /> Cancelar código
                </Button>
              </div>
            )}
            <label className="flex items-center gap-2 text-sm font-semibold">
              <input type="checkbox" className="size-4 accent-[var(--primary)]" checked={thirdParty} onChange={(e) => setThirdParty(e.target.checked)} />
              Outra pessoa vai retirar por mim
            </label>
            {thirdParty && (
              <label className="flex flex-col gap-1.5 text-sm font-semibold">
                Nome da pessoa autorizada
                <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={120} className="h-12" />
              </label>
            )}
            <Button size="xl" disabled={issue.pending || (thirdParty && name.trim().length < 2)} onClick={() => void issue.run()}>
              {thirdParty ? <UserPlus /> : <QrCode />} {thirdParty ? 'Autorizar e gerar código' : 'Gerar QR Code de retirada'}
            </Button>
          </>
        )}
      </CardContent>
    </Card>
  )
}

export default function ResidentPackageDetailPage() {
  const { id = '' } = useParams()
  const api = useApi()
  const query = useQuery(() => api.getPackage(id), [id])
  return (
    <>
      <PageHeader title="Minha encomenda" />
      <QueryView query={query}>
        {(pkg) =>
          pkg ? (
            <PackageSummary
              pkg={pkg}
              showLocation={false}
              actions={
                <>
                  <PickupCard pkg={pkg} onChanged={query.reload} />
                  <Button asChild variant="ghost" className="self-start">
                    <Link to="/morador">
                      <ArrowLeft /> Voltar
                    </Link>
                  </Button>
                </>
              }
            />
          ) : (
            <EmptyState title="Encomenda não encontrada" />
          )
        }
      </QueryView>
    </>
  )
}
