import { BarChart3, CheckCircle2, Clock, TriangleAlert, Truck } from 'lucide-react'
import { PageHeader } from '@/components/common/page-header'
import { EmptyState } from '@/components/common/states'
import { StatCard } from '@/components/dashboard/stat-card'
import { useAuth } from '@/contexts/auth-context'
import { useApi } from '@/hooks/use-api'
import { useQuery } from '@/hooks/use-query'
import { NoCondominiumSelected } from './no-condominium'

export default function ReportsPage() {
  const condoId = useAuth().active?.condominium.id
  const api = useApi()
  const stats = useQuery(() => (condoId ? api.getPackageStats(condoId) : Promise.resolve(undefined)), [condoId])
  if (!condoId) return <NoCondominiumSelected />
  return (
    <>
      <PageHeader title="Relatórios" description="Indicadores do dia. Relatórios por período e exportação chegam na próxima etapa." />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Aguardando retirada" value={stats.data?.awaitingPickup} icon={Clock} tone="accent" />
        <StatCard label="Recebidas hoje" value={stats.data?.receivedToday} icon={Truck} />
        <StatCard label="Retiradas hoje" value={stats.data?.deliveredToday} icon={CheckCircle2} tone="info" />
        <StatCard label="Ocorrências abertas" value={stats.data?.incidents} icon={TriangleAlert} tone="danger" />
      </div>
      <div className="mt-6">
        <EmptyState
          icon={BarChart3}
          title="Relatórios detalhados em desenvolvimento"
          description="Tempo médio até a retirada, volume por transportadora e por unidade, e exportação CSV estão planejados para a próxima fase."
        />
      </div>
    </>
  )
}
