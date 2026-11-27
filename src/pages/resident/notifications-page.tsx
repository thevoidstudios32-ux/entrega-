import { Link } from 'react-router'
import { Bell, CheckCheck } from 'lucide-react'
import { PageHeader } from '@/components/common/page-header'
import { EmptyState, QueryView } from '@/components/common/states'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { useApi } from '@/hooks/use-api'
import { useMutation } from '@/hooks/use-mutation'
import { useQuery } from '@/hooks/use-query'
import { cn } from '@/lib/utils'
import { formatRelative } from '@/utils/format'

export default function NotificationsPage() {
  const api = useApi()
  const query = useQuery(() => api.listNotifications(), [])
  const markAll = useMutation(() => api.markAllNotificationsRead(), { onSuccess: query.reload })
  const markOne = useMutation((id: string) => api.markNotificationRead(id), { onSuccess: query.reload })
  const unread = query.data?.filter((n) => !n.read_at).length ?? 0

  return (
    <>
      <PageHeader
        title="Notificações"
        description={unread ? `${unread} não lida${unread > 1 ? 's' : ''}` : 'Tudo em dia.'}
        actions={
          unread > 0 && (
            <Button variant="outline" size="sm" disabled={markAll.pending} onClick={() => void markAll.run()}>
              <CheckCheck /> Marcar todas como lidas
            </Button>
          )
        }
      />
      <QueryView query={query}>
        {(items) =>
          items.length === 0 ? (
            <EmptyState icon={Bell} title="Nenhuma notificação" />
          ) : (
            <ul className="flex flex-col gap-2">
              {items.map((n) => (
                <li key={n.id}>
                  <Card className={cn('flex gap-3 p-4', !n.read_at && 'border-primary/40 bg-primary/[0.03]')}>
                    <span className={cn('mt-1.5 size-2.5 shrink-0 rounded-full', n.read_at ? 'bg-transparent' : 'bg-accent')} aria-hidden />
                    <div className="min-w-0 flex-1">
                      <p className="font-bold">{n.title}</p>
                      <p className="text-sm text-muted-foreground">{n.body}</p>
                      <div className="mt-2 flex flex-wrap items-center gap-3 text-xs">
                        <span className="text-muted-foreground">{formatRelative(n.created_at)}</span>
                        {n.package_id && (
                          <Link className="font-bold text-primary hover:underline" to={`/morador/encomendas/${n.package_id}`}>
                            Ver encomenda
                          </Link>
                        )}
                        {!n.read_at && (
                          <button className="font-bold text-muted-foreground hover:text-foreground" onClick={() => void markOne.run(n.id)}>
                            Marcar como lida
                          </button>
                        )}
                      </div>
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
