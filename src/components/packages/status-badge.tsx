import { Badge } from '@/components/ui/badge'
import { STATUS_BADGE, STATUS_LABEL } from '@/lib/package-status'
import type { PackageStatus } from '@/types/database'

export function StatusBadge({ status }: { status: PackageStatus }) {
  return <Badge variant={STATUS_BADGE[status]}>{STATUS_LABEL[status]}</Badge>
}
