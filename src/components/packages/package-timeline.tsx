import {
  Ban,
  CheckCircle2,
  Camera,
  CirclePlus,
  EyeOff,
  KeyRound,
  MapPin,
  MessageSquare,
  PencilLine,
  RefreshCw,
  ShieldAlert,
  type LucideIcon,
} from 'lucide-react'
import type { Json, PackageEventRow, PackageEventType } from '@/types/database'
import { STATUS_LABEL } from '@/lib/package-status'
import { formatDateTime } from '@/utils/format'

const EVENT_META: Record<PackageEventType, { icon: LucideIcon; label: string }> = {
  CREATED: { icon: CirclePlus, label: 'Encomenda registrada na portaria' },
  STATUS_CHANGED: { icon: RefreshCw, label: 'Status alterado' },
  LOCATION_CHANGED: { icon: MapPin, label: 'Local de armazenamento alterado' },
  PHOTO_ADDED: { icon: Camera, label: 'Fotografia adicionada' },
  DETAILS_UPDATED: { icon: PencilLine, label: 'Dados atualizados' },
  NOTE: { icon: MessageSquare, label: 'Observação' },
  PICKUP_CODE_ISSUED: { icon: KeyRound, label: 'Código de retirada gerado' },
  PICKUP_CODE_REVOKED: { icon: Ban, label: 'Código de retirada cancelado' },
  PICKUP_FAILED_ATTEMPT: { icon: ShieldAlert, label: 'Tentativa de retirada com PIN inválido' },
  DELIVERED: { icon: CheckCircle2, label: 'Encomenda retirada' },
  ANONYMIZED: { icon: EyeOff, label: 'Dados pessoais anonimizados (retenção)' },
}

function str(data: Json, key: string): string | null {
  if (data && typeof data === 'object' && !Array.isArray(data)) {
    const v = data[key]
    return typeof v === 'string' ? v : null
  }
  return null
}

function detail(e: PackageEventRow): string | null {
  if (e.event_type === 'STATUS_CHANGED' && e.from_status && e.to_status)
    return `${STATUS_LABEL[e.from_status]} → ${STATUS_LABEL[e.to_status]}${str(e.data, 'note') ? ` · ${str(e.data, 'note')}` : ''}`
  if (e.event_type === 'NOTE') return str(e.data, 'text')
  if (e.event_type === 'DELIVERED') {
    const who = str(e.data, 'delivered_to_name')
    const note = str(e.data, 'note')
    return [who && `Retirada por ${who}`, note].filter(Boolean).join(' · ') || null
  }
  return null
}

/** Histórico imutável da encomenda (package_events). */
export function PackageTimeline({ events }: { events: PackageEventRow[] }) {
  if (events.length === 0) return <p className="text-sm text-muted-foreground">Sem eventos registrados.</p>
  return (
    <ol className="relative flex flex-col gap-5 border-l-2 border-border pl-6">
      {events.map((e) => {
        const meta = EVENT_META[e.event_type]
        const d = detail(e)
        return (
          <li key={e.id} className="relative">
            <span className="absolute -left-[37px] flex size-7 items-center justify-center rounded-full border-2 border-background bg-secondary text-primary">
              <meta.icon className="size-3.5" aria-hidden />
            </span>
            <p className="text-sm font-bold leading-tight">{meta.label}</p>
            {d && <p className="mt-0.5 text-sm text-muted-foreground">{d}</p>}
            <p className="mt-0.5 text-xs text-muted-foreground">{formatDateTime(e.created_at)}</p>
          </li>
        )
      })}
    </ol>
  )
}
