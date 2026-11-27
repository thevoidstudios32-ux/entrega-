import { QRCodeSVG } from 'qrcode.react'
import { Clock, ShieldCheck } from 'lucide-react'
import { buildQrPayload } from '@/lib/pickup'
import type { IssuedPickupCode } from '@/types/domain'
import { formatDateTime } from '@/utils/format'

/**
 * Exibe QR Code e PIN recém-emitidos. Os valores em claro existem apenas
 * nesta tela: o servidor guarda somente os hashes.
 */
export function PickupCodeDisplay({ code }: { code: IssuedPickupCode }) {
  return (
    <div className="flex flex-col items-center gap-4 text-center">
      <div className="rounded-2xl border-4 border-brand-deep bg-white p-4">
        <QRCodeSVG value={buildQrPayload(code.token)} size={208} level="M" fgColor="#103C30" marginSize={0} title="QR Code de retirada" />
      </div>
      <div>
        <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">PIN alternativo</p>
        <p className="font-mono text-4xl font-extrabold tracking-[0.3em] text-brand-deep" aria-label={`PIN ${code.pin.split('').join(' ')}`}>
          {code.pin}
        </p>
      </div>
      <p className="inline-flex items-center gap-1.5 text-sm text-muted-foreground">
        <Clock className="size-4" aria-hidden /> Válido até {formatDateTime(code.expiresAt)} · uso único
      </p>
      <p className="inline-flex items-start gap-1.5 text-left text-xs text-muted-foreground">
        <ShieldCheck className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
        Não compartilhe publicamente. Por segurança, este código não poderá ser exibido novamente; se perdê-lo, gere um novo.
      </p>
    </div>
  )
}
