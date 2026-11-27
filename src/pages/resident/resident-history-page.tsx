import { History } from 'lucide-react'
import { PageHeader } from '@/components/common/page-header'
import { EmptyState, QueryView } from '@/components/common/states'
import { PackageList } from '@/components/packages/package-list'
import { useActiveCondominium } from '@/contexts/auth-context'
import { useApi } from '@/hooks/use-api'
import { useQuery } from '@/hooks/use-query'

export default function ResidentHistoryPage() {
  const api = useApi()
  const { condominium } = useActiveCondominium()
  const query = useQuery(() => api.listPackages(condominium.id, { statuses: ['DELIVERED', 'RETURNED'] }), [condominium.id])
  return (
    <>
      <PageHeader title="Histórico" description="Encomendas já retiradas ou devolvidas." />
      <QueryView query={query}>
        {(items) =>
          items.length ? (
            <PackageList items={items} hrefBase="/morador/encomendas" showUnit={false} />
          ) : (
            <EmptyState icon={History} title="Sem histórico ainda" />
          )
        }
      </QueryView>
    </>
  )
}
