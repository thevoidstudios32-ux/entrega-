import { Link } from 'react-router'
import { PackageOpen, QrCode } from 'lucide-react'
import { PageHeader } from '@/components/common/page-header'
import { EmptyState, QueryView } from '@/components/common/states'
import { StatusBadge } from '@/components/packages/status-badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { useActiveCondominium, useAuth } from '@/contexts/auth-context'
import { useApi } from '@/hooks/use-api'
import { useQuery } from '@/hooks/use-query'
import { formatPackageNumber, formatRelative } from '@/utils/format'

export default function MyPackagesPage() {
  const api = useApi()
  const { user } = useAuth()
  const { condominium } = useActiveCondominium()
  const query = useQuery(() => api.listPackages(condominium.id, { statuses: ['RECEIVED', 'STORED', 'INCIDENT'] }), [condominium.id])
  const first = user?.profile.full_name.split(' ')[0]

  return (
    <>
      <PageHeader title={first ? `Olá, ${first}` : 'Minhas encomendas'} description="Encomendas aguardando você na portaria." />
      <QueryView query={query}>
        {(items) =>
          items.length === 0 ? (
            <EmptyState icon={PackageOpen} title="Nada esperando por você" description="Avisaremos aqui quando uma encomenda chegar." />
          ) : (
            <ul className="grid gap-3 sm:grid-cols-2">
              {items.map((p) => (
                <li key={p.id}>
                  <Card className="flex h-full flex-col gap-3 p-5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-mono text-xs font-bold text-muted-foreground">{formatPackageNumber(p.package_number)}</p>
                        <p className="text-lg font-extrabold">{p.carrier}</p>
                      </div>
                      <StatusBadge status={p.status} />
                    </div>
                    <p className="text-sm text-muted-foreground">
                      Para <strong className="text-foreground">{p.recipient_name}</strong> · chegou {formatRelative(p.received_at)}
                    </p>
                    <div className="mt-auto flex gap-2">
                      {p.status !== 'INCIDENT' ? (
                        <Button asChild className="flex-1" size="lg">
                          <Link to={`/morador/encomendas/${p.id}`}>
                            <QrCode /> Retirar
                          </Link>
                        </Button>
                      ) : (
                        <Button asChild variant="outline" className="flex-1" size="lg">
                          <Link to={`/morador/encomendas/${p.id}`}>Ver ocorrência</Link>
                        </Button>
                      )}
                    </div>
                  </Card>
                </li>
              ))}
            </ul>
          )
        }
      </QueryView>
    </>
  )
}
