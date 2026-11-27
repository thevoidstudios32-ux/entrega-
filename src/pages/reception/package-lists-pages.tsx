import { PageHeader } from '@/components/common/page-header'
import { PackageBrowser } from '@/components/packages/package-browser'

const HREF = '/portaria/encomendas'

export function PendingPackagesPage() {
  return (
    <>
      <PageHeader title="Encomendas pendentes" description="Recebidas e armazenadas, aguardando retirada." />
      <PackageBrowser statuses={['RECEIVED', 'STORED']} filterable hrefBase={HREF} emptyTitle="Nenhuma encomenda pendente" />
    </>
  )
}

export function SearchPackagesPage() {
  return (
    <>
      <PageHeader title="Buscar encomendas" description="Pesquise em todas as encomendas do condomínio." />
      <PackageBrowser
        statuses={['RECEIVED', 'STORED', 'INCIDENT', 'DELIVERED', 'RETURNED']}
        filterable
        hrefBase={HREF}
        emptyTitle="Nenhuma encomenda encontrada"
        autoFocus
      />
    </>
  )
}

export function IncidentsPage() {
  return (
    <>
      <PageHeader title="Ocorrências" description="Encomendas danificadas, extraviadas ou com problemas." />
      <PackageBrowser statuses={['INCIDENT']} hrefBase={HREF} emptyTitle="Nenhuma ocorrência aberta" />
    </>
  )
}

export function ReceptionHistoryPage() {
  return (
    <>
      <PageHeader title="Histórico" description="Encomendas retiradas ou devolvidas." />
      <PackageBrowser statuses={['DELIVERED', 'RETURNED']} filterable hrefBase={HREF} emptyTitle="Nenhuma encomenda finalizada" />
    </>
  )
}
