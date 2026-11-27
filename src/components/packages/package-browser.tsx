import { useState } from 'react'
import { Search } from 'lucide-react'
import { EmptyState, QueryView } from '@/components/common/states'
import { Input } from '@/components/ui/input'
import { useActiveCondominium } from '@/contexts/auth-context'
import { useApi } from '@/hooks/use-api'
import { useDebouncedValue } from '@/hooks/use-debounced-value'
import { useQuery } from '@/hooks/use-query'
import { STATUS_LABEL } from '@/lib/package-status'
import { cn } from '@/lib/utils'
import type { PackageStatus } from '@/types/database'
import { PackageList } from './package-list'

/** Lista pesquisável de encomendas com filtro de status (portaria/admin). */
export function PackageBrowser({
  statuses,
  filterable = false,
  hrefBase,
  emptyTitle,
  autoFocus,
}: {
  statuses: PackageStatus[]
  filterable?: boolean
  hrefBase: string
  emptyTitle: string
  autoFocus?: boolean
}) {
  const api = useApi()
  const { condominium } = useActiveCondominium()
  const [term, setTerm] = useState('')
  const [selected, setSelected] = useState<PackageStatus[]>(statuses)
  const search = useDebouncedValue(term)
  const key = selected.join(',')
  const query = useQuery(
    () => api.listPackages(condominium.id, { statuses: selected, search, limit: 100 }),
    [condominium.id, key, search],
  )

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input
            type="search"
            value={term}
            onChange={(e) => setTerm(e.target.value)}
            placeholder="Buscar por destinatário, número (#0042), transportadora ou rastreio"
            className="h-12 pl-9 text-base"
            aria-label="Buscar encomendas"
            autoFocus={autoFocus}
          />
        </div>
      </div>
      {filterable && (
        <div className="flex flex-wrap gap-2" role="group" aria-label="Filtrar por status">
          {statuses.map((s) => {
            const on = selected.includes(s)
            return (
              <button
                key={s}
                type="button"
                aria-pressed={on}
                onClick={() => setSelected((cur) => (on ? (cur.length > 1 ? cur.filter((x) => x !== s) : cur) : [...cur, s]))}
                className={cn(
                  'h-9 rounded-full border px-4 text-sm font-bold transition-colors',
                  on ? 'border-primary bg-primary text-primary-foreground' : 'bg-card text-muted-foreground hover:border-primary/40',
                )}
              >
                {STATUS_LABEL[s]}
              </button>
            )
          })}
        </div>
      )}
      <QueryView query={query}>
        {(items) =>
          items.length ? (
            <PackageList items={items} hrefBase={hrefBase} />
          ) : (
            <EmptyState title={emptyTitle} description={search ? 'Nenhum resultado para a busca.' : undefined} />
          )
        }
      </QueryView>
    </div>
  )
}
