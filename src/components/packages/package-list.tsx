import { Link } from 'react-router'
import { ChevronRight, MapPin, Package } from 'lucide-react'
import { Card } from '@/components/ui/card'
import type { PackageListItem } from '@/types/domain'
import { formatPackageNumber, formatRelative, formatShortDateTime, unitLabel } from '@/utils/format'
import { StatusBadge } from './status-badge'

/** Lista de encomendas em cards — funciona bem de smartphone a desktop. */
export function PackageList({ items, hrefBase, showUnit = true }: { items: PackageListItem[]; hrefBase: string; showUnit?: boolean }) {
  return (
    <ul className="flex flex-col gap-2.5">
      {items.map((p) => (
        <li key={p.id}>
          <Card className="transition-colors hover:border-primary/40">
            <Link to={`${hrefBase}/${p.id}`} className="flex items-center gap-4 p-4">
              <span className="hidden size-11 shrink-0 items-center justify-center rounded-xl bg-secondary text-primary sm:flex">
                <Package className="size-5" aria-hidden />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="font-mono text-xs font-bold text-muted-foreground">{formatPackageNumber(p.package_number)}</span>
                  <span className="truncate font-bold">{p.recipient_name}</span>
                  <StatusBadge status={p.status} />
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-sm text-muted-foreground">
                  {showUnit && <span className="font-semibold text-foreground/80">{unitLabel(p.building?.name, p.unit?.identifier)}</span>}
                  <span>{p.carrier}</span>
                  {p.storage_location && (
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="size-3.5" aria-hidden />
                      {p.storage_location.code}
                    </span>
                  )}
                  <span title={formatShortDateTime(p.received_at)}>{formatRelative(p.received_at)}</span>
                </div>
              </div>
              <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />
            </Link>
          </Card>
        </li>
      ))}
    </ul>
  )
}
