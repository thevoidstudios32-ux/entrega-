import { Link } from 'react-router'
import { CheckCircle2, Clock, PackagePlus, PackageSearch, ScanLine, Search, TriangleAlert, Truck } from 'lucide-react'
import { PageHeader } from '@/components/common/page-header'
import { EmptyState, QueryView } from '@/components/common/states'
import { StatCard } from '@/components/dashboard/stat-card'
import { PackageList } from '@/components/packages/package-list'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { useActiveCondominium } from '@/contexts/auth-context'
import { useApi } from '@/hooks/use-api'
import { useQuery } from '@/hooks/use-query'

const QUICK_ACTIONS = [
  { to: '/portaria/receber', label: 'Receber encomenda', description: 'Registrar com foto e local', icon: PackagePlus, primary: true },
  { to: '/portaria/retirada', label: 'Registrar retirada', description: 'QR Code, PIN ou manual', icon: ScanLine },
  { to: '/portaria/buscar', label: 'Buscar encomenda', description: 'Nome, número ou rastreio', icon: Search },
]

export default function ReceptionDashboardPage() {
  const api = useApi()
  const { condominium } = useActiveCondominium()
  const stats = useQuery(() => api.getPackageStats(condominium.id), [condominium.id])
  const pending = useQuery(() => api.listPackages(condominium.id, { statuses: ['RECEIVED', 'STORED'], limit: 8 }), [condominium.id])

  return (
    <>
      <PageHeader title="Painel da portaria" description={condominium.name} />

      <div className="grid gap-3 sm:grid-cols-3">
        {QUICK_ACTIONS.map((a) => (
          <Link
            key={a.to}
            to={a.to}
            className={
              a.primary
                ? 'group flex items-center gap-4 rounded-xl bg-primary p-5 text-primary-foreground shadow-sm transition-colors hover:bg-primary/90'
                : 'group flex items-center gap-4 rounded-xl border bg-card p-5 transition-colors hover:border-primary/40'
            }
          >
            <span className={a.primary ? 'flex size-12 items-center justify-center rounded-xl bg-white/15' : 'flex size-12 items-center justify-center rounded-xl bg-secondary text-primary'}>
              <a.icon className="size-6" aria-hidden />
            </span>
            <span>
              <span className="block text-base font-extrabold">{a.label}</span>
              <span className={a.primary ? 'block text-sm text-white/80' : 'block text-sm text-muted-foreground'}>{a.description}</span>
            </span>
          </Link>
        ))}
      </div>

      <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Aguardando retirada" value={stats.data?.awaitingPickup} icon={Clock} tone="accent" />
        <StatCard label="Recebidas hoje" value={stats.data?.receivedToday} icon={Truck} />
        <StatCard label="Retiradas hoje" value={stats.data?.deliveredToday} icon={CheckCircle2} tone="info" />
        <StatCard label="Ocorrências abertas" value={stats.data?.incidents} icon={TriangleAlert} tone="danger" />
      </div>

      <Card className="mt-6 p-5">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="text-lg font-extrabold">Últimas pendentes</h2>
          <Button asChild variant="ghost" size="sm">
            <Link to="/portaria/pendentes">
              <PackageSearch /> Ver todas
            </Link>
          </Button>
        </div>
        <QueryView query={pending}>
          {(items) =>
            items.length ? (
              <PackageList items={items} hrefBase="/portaria/encomendas" />
            ) : (
              <EmptyState title="Nenhuma encomenda pendente" description="Tudo entregue por aqui." />
            )
          }
        </QueryView>
      </Card>
    </>
  )
}
