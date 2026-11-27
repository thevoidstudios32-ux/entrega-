import type { ReactNode } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import type { PackageDetails } from '@/types/domain'
import { formatDateTime, formatPackageNumber, unitLabel } from '@/utils/format'
import { PackagePhoto } from './package-photo'
import { PackageTimeline } from './package-timeline'
import { StatusBadge } from './status-badge'

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5 sm:flex-row sm:gap-4">
      <dt className="w-40 shrink-0 text-sm font-semibold text-muted-foreground">{label}</dt>
      <dd className="text-sm">{children ?? '—'}</dd>
    </div>
  )
}

/** Detalhes completos da encomenda; `actions` recebe as ações do papel atual. */
export function PackageSummary({ pkg, actions, showLocation = true }: { pkg: PackageDetails; actions?: ReactNode; showLocation?: boolean }) {
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
      <div className="flex flex-col gap-6">
        <Card>
          <CardHeader className="flex-row flex-wrap items-center justify-between gap-2">
            <div>
              <p className="font-mono text-xs font-bold text-muted-foreground">{formatPackageNumber(pkg.package_number)}</p>
              <CardTitle className="text-xl">{pkg.recipient_name}</CardTitle>
            </div>
            <StatusBadge status={pkg.status} />
          </CardHeader>
          <CardContent>
            <dl className="flex flex-col gap-3">
              <Row label="Unidade">{unitLabel(pkg.building?.name, pkg.unit?.identifier)}</Row>
              <Row label="Transportadora">{pkg.carrier}</Row>
              <Row label="Código de rastreio">{pkg.tracking_code && <span className="font-mono">{pkg.tracking_code}</span>}</Row>
              <Row label="Descrição">{pkg.description}</Row>
              {showLocation && (
                <Row label="Localização física">
                  {pkg.storage_location ? `${pkg.storage_location.code} · ${pkg.storage_location.name}` : null}
                </Row>
              )}
              <Row label="Recebida em">{formatDateTime(pkg.received_at)}</Row>
              {pkg.delivered_at && (
                <Row label="Retirada em">
                  {formatDateTime(pkg.delivered_at)}
                  {pkg.delivered_to_name ? ` · por ${pkg.delivered_to_name}` : ''}
                </Row>
              )}
              {pkg.notes && <Row label="Observações">{pkg.notes}</Row>}
            </dl>
          </CardContent>
        </Card>
        {actions}
      </div>
      <div className="flex flex-col gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Fotografia</CardTitle>
          </CardHeader>
          <CardContent>
            <PackagePhoto path={pkg.photo_path} alt={`Foto da encomenda ${formatPackageNumber(pkg.package_number)}`} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Histórico</CardTitle>
          </CardHeader>
          <CardContent className="pl-8">
            <PackageTimeline events={pkg.events} />
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
