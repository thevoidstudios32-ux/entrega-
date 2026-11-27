import { Ban, KeyRound } from 'lucide-react'
import { PageHeader } from '@/components/common/page-header'
import { EmptyState, QueryView } from '@/components/common/states'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { useActiveCondominium } from '@/contexts/auth-context'
import { useApi } from '@/hooks/use-api'
import { useMutation } from '@/hooks/use-mutation'
import { useQuery } from '@/hooks/use-query'
import type { PickupStatus } from '@/types/database'
import { formatDateTime } from '@/utils/format'

const LABEL: Record<PickupStatus, { text: string; variant: 'default' | 'neutral' | 'destructive' | 'accent' }> = {
  ACTIVE: { text: 'Ativo', variant: 'accent' },
  USED: { text: 'Utilizado', variant: 'default' },
  REVOKED: { text: 'Cancelado', variant: 'neutral' },
  EXPIRED: { text: 'Expirado', variant: 'neutral' },
  BLOCKED: { text: 'Bloqueado', variant: 'destructive' },
}

export default function AuthorizationsPage() {
  const api = useApi()
  const { condominium } = useActiveCondominium()
  const query = useQuery(() => api.listPickupAuthorizations(condominium.id), [condominium.id])
  const revoke = useMutation(async (id: string) => api.revokePickupCode(id), { success: 'Autorização cancelada.', onSuccess: query.reload })

  return (
    <>
      <PageHeader title="Autorizações de retirada" description="Códigos gerados para você ou para pessoas autorizadas." />
      <QueryView query={query}>
        {(items) =>
          items.length === 0 ? (
            <EmptyState icon={KeyRound} title="Nenhuma autorização" description="Gere um código na tela da encomenda." />
          ) : (
            <ul className="flex flex-col gap-2.5">
              {items.map((a) => {
                const expired = a.status === 'ACTIVE' && new Date(a.expires_at) <= new Date()
                const meta = expired ? LABEL.EXPIRED : LABEL[a.status]
                return (
                  <li key={a.id}>
                    <Card className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center">
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <span className="font-bold">{a.authorized_name ?? 'Próprio morador'}</span>
                          <Badge variant={meta.variant}>{meta.text}</Badge>
                        </div>
                        <p className="text-sm text-muted-foreground">
                          Gerado em {formatDateTime(a.created_at)} · {a.used_at ? `utilizado em ${formatDateTime(a.used_at)}` : `válido até ${formatDateTime(a.expires_at)}`}
                        </p>
                      </div>
                      {a.status === 'ACTIVE' && !expired && (
                        <Button variant="outline" size="sm" disabled={revoke.pending} onClick={() => void revoke.run(a.id)}>
                          <Ban /> Cancelar
                        </Button>
                      )}
                    </Card>
                  </li>
                )
              })}
            </ul>
          )
        }
      </QueryView>
    </>
  )
}
