import { Link } from 'react-router'
import { Building, CheckCircle2, Clock, DoorOpen, PackageSearch, TriangleAlert, Truck, Users } from 'lucide-react'
import { PageHeader } from '@/components/common/page-header'
import { EmptyState, QueryView } from '@/components/common/states'
import { StatCard } from '@/components/dashboard/stat-card'
import { PackageList } from '@/components/packages/package-list'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { useAuth } from '@/contexts/auth-context'
import { useApi } from '@/hooks/use-api'
import { useQuery } from '@/hooks/use-query'
import { NoCondominiumSelected } from './no-condominium'

export default function AdminDashboardPage() {
  const { active } = useAuth()
  if (!active) return <NoCondominiumSelected />
  return <Dashboard condoId={active.condominium.id} condoName={active.condominium.name} />
}

function Dashboard({ condoId, condoName }: { condoId: string; condoName: string }) {
  const api = useApi()
  const stats = useQuery(() => api.getPackageStats(condoId), [condoId])
  const structure = useQuery(
    async () => {
      const [b, u, r] = await Promise.all([api.listBuildings(condoId), api.listUnits(condoId), api.listResidents(condoId)])
      return { buildings: b.length, units: u.length, residents: r.length }
    },
    [condoId],
  )
  const recent = useQuery(() => api.listPackages(condoId, { limit: 6 }), [condoId])

  return (
    <>
      <PageHeader
        title="Dashboard"
        description={condoName}
        actions={
          <Button asChild variant="outline">
            <Link to="/portaria">
              <PackageSearch /> Abrir portaria
            </Link>
          </Button>
        }
      />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Aguardando retirada" value={stats.data?.awaitingPickup} icon={Clock} tone="accent" />
        <StatCard label="Recebidas hoje" value={stats.data?.receivedToday} icon={Truck} />
        <StatCard label="Retiradas hoje" value={stats.data?.deliveredToday} icon={CheckCircle2} tone="info" />
        <StatCard label="Ocorrências abertas" value={stats.data?.incidents} icon={TriangleAlert} tone="danger" />
      </div>
      <div className="mt-3 grid gap-3 sm:grid-cols-3">
        <StatCard label="Blocos" value={structure.data?.buildings} icon={Building} />
        <StatCard label="Unidades" value={structure.data?.units} icon={DoorOpen} />
        <StatCard label="Moradores cadastrados" value={structure.data?.residents} icon={Users} />
      </div>
      <Card className="mt-6 p-5">
        <h2 className="mb-4 text-lg font-extrabold">Movimentação recente</h2>
        <QueryView query={recent}>
          {(items) =>
            items.length ? <PackageList items={items} hrefBase="/admin/encomendas" /> : <EmptyState title="Nenhuma encomenda registrada ainda" />
          }
        </QueryView>
      </Card>
    </>
  )
}
