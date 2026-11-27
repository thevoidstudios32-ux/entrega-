import { useCallback, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { CheckCircle2, Hash, IdCard, PackageCheck, QrCode, ScanLine, XCircle } from 'lucide-react'
import { toast } from 'sonner'
import { PageHeader } from '@/components/common/page-header'
import { QrScanner } from '@/components/packages/qr-scanner'
import { StatusBadge } from '@/components/packages/status-badge'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { NativeSelect } from '@/components/ui/select'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Textarea } from '@/components/ui/textarea'
import { useActiveCondominium } from '@/contexts/auth-context'
import { useApi } from '@/hooks/use-api'
import { useQuery } from '@/hooks/use-query'
import { isValidPin, parseQrPayload, pickupReasonMessage } from '@/lib/pickup'
import { manualPickupSchema } from '@/lib/validation'
import type { PickupLookup, PickupResult } from '@/types/domain'
import { formatPackageNumber, unitLabel } from '@/utils/format'

function ResultBanner({ result }: { result: PickupResult }) {
  if (result.ok)
    return (
      <Alert variant="success">
        <CheckCircle2 />
        <div>
          <AlertTitle>Retirada registrada</AlertTitle>
          <AlertDescription>
            Encomenda {result.package_number ? formatPackageNumber(result.package_number) : ''} entregue a {result.delivered_to_name}.{' '}
            {result.package_id && (
              <Link className="font-bold text-primary underline" to={`/portaria/encomendas/${result.package_id}`}>
                Ver histórico
              </Link>
            )}
          </AlertDescription>
        </div>
      </Alert>
    )
  return (
    <Alert variant="destructive">
      <XCircle />
      <div>
        <AlertTitle>Retirada não autorizada</AlertTitle>
        <AlertDescription>
          {pickupReasonMessage(result.reason)}
          {result.remaining_attempts !== undefined && result.reason === 'INVALID_PIN' && ` Tentativas restantes: ${result.remaining_attempts}.`}
        </AlertDescription>
      </div>
    </Alert>
  )
}

export default function PickupPage() {
  const api = useApi()
  const { condominium } = useActiveCondominium()
  const [params] = useSearchParams()
  const preselected = params.get('pacote') ?? ''
  const pending = useQuery(() => api.listPackages(condominium.id, { statuses: ['RECEIVED', 'STORED', 'INCIDENT'], limit: 200 }), [condominium.id])

  const [result, setResult] = useState<PickupResult | null>(null)
  const [busy, setBusy] = useState(false)

  // QR
  const [tokenInput, setTokenInput] = useState('')
  const [lookup, setLookup] = useState<(PickupLookup & { token: string }) | null>(null)
  // PIN / manual
  const [packageId, setPackageId] = useState(preselected)
  const [pin, setPin] = useState('')
  const [manualName, setManualName] = useState('')
  const [manualNote, setManualNote] = useState('')
  const [manualErrors, setManualErrors] = useState<Record<string, string>>({})

  const selected = useMemo(() => pending.data?.find((p) => p.id === packageId), [pending.data, packageId])

  async function run(action: () => Promise<PickupResult>) {
    setBusy(true)
    setResult(null)
    try {
      const r = await action()
      setResult(r)
      if (r.ok) {
        toast.success('Retirada registrada.')
        setLookup(null)
        setTokenInput('')
        setPin('')
        setManualName('')
        setManualNote('')
        setPackageId('')
        pending.reload()
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Falha ao validar a retirada.')
    } finally {
      setBusy(false)
    }
  }

  const doLookup = useCallback(
    async (raw: string) => {
      setResult(null)
      const token = parseQrPayload(raw)
      if (!token) {
        setResult({ ok: false, reason: 'INVALID_FORMAT' })
        return
      }
      setBusy(true)
      try {
        const r = await api.lookupPickupToken(condominium.id, token)
        if (!r.package && !r.ok) setResult({ ok: false, reason: (r.reason as PickupResult['reason']) ?? 'NOT_FOUND' })
        else setLookup({ ...r, token })
      } catch (e) {
        toast.error(e instanceof Error ? e.message : 'Falha ao consultar o código.')
      } finally {
        setBusy(false)
      }
    },
    [api, condominium.id],
  )

  const packageSelect = (
    <label className="flex flex-col gap-1.5 text-sm font-semibold">
      Encomenda
      <NativeSelect value={packageId} onChange={(e) => setPackageId(e.target.value)} className="h-12 text-base">
        <option value="">Selecione a encomenda</option>
        {pending.data?.map((p) => (
          <option key={p.id} value={p.id}>
            {formatPackageNumber(p.package_number)} · {p.recipient_name} · {unitLabel(p.building?.name, p.unit?.identifier)}
          </option>
        ))}
      </NativeSelect>
    </label>
  )

  return (
    <>
      <PageHeader title="Retirada de encomendas" description="Toda retirada é validada no servidor e registrada com o funcionário responsável." />
      {result && (
        <div className="mb-5">
          <ResultBanner result={result} />
        </div>
      )}
      <Tabs defaultValue={preselected ? 'pin' : 'qr'}>
        <TabsList>
          <TabsTrigger value="qr">
            <QrCode /> QR Code
          </TabsTrigger>
          <TabsTrigger value="pin">
            <Hash /> PIN
          </TabsTrigger>
          <TabsTrigger value="manual">
            <IdCard /> Manual
          </TabsTrigger>
        </TabsList>

        <TabsContent value="qr">
          <Card>
            <CardHeader>
              <CardTitle>Ler QR Code do morador</CardTitle>
              <CardDescription>O QR Code sozinho não libera nada: o servidor confere validade, expiração e uso único.</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <QrScanner onResult={(raw) => void doLookup(raw)} />
              <form
                className="flex flex-col gap-2 sm:flex-row"
                onSubmit={(e) => {
                  e.preventDefault()
                  void doLookup(tokenInput)
                }}
              >
                <Input
                  value={tokenInput}
                  onChange={(e) => setTokenInput(e.target.value)}
                  placeholder="Código do QR (leitor USB ou digitação)"
                  className="h-12 font-mono"
                  aria-label="Código do QR"
                  autoComplete="off"
                />
                <Button type="submit" size="lg" disabled={busy || !tokenInput.trim()}>
                  <ScanLine /> Consultar
                </Button>
              </form>

              {lookup?.package && (
                <div className="rounded-xl border bg-secondary/60 p-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-sm font-bold">{formatPackageNumber(lookup.package.package_number)}</span>
                    <span className="font-bold">{lookup.package.recipient_name}</span>
                    <StatusBadge status={lookup.package.status} />
                  </div>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {lookup.package.carrier}
                    {lookup.authorized_name ? ` · Retirada autorizada para: ${lookup.authorized_name}` : ''}
                  </p>
                  {lookup.ok ? (
                    <Button
                      className="mt-4 w-full sm:w-auto"
                      size="lg"
                      disabled={busy}
                      onClick={() => void run(() => api.confirmPickup(condominium.id, { method: 'QR_CODE', token: lookup.token }))}
                    >
                      <PackageCheck /> Confirmar entrega
                    </Button>
                  ) : (
                    <p className="mt-3 text-sm font-semibold text-destructive">{pickupReasonMessage(lookup.reason)}</p>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="pin">
          <Card>
            <CardHeader>
              <CardTitle>Validar PIN</CardTitle>
              <CardDescription>Selecione a encomenda e digite o PIN de 6 dígitos informado pelo morador.</CardDescription>
            </CardHeader>
            <CardContent>
              <form
                className="flex flex-col gap-4"
                onSubmit={(e) => {
                  e.preventDefault()
                  void run(() => api.confirmPickup(condominium.id, { method: 'PIN', packageId, pin }))
                }}
              >
                {packageSelect}
                <label className="flex flex-col gap-1.5 text-sm font-semibold">
                  PIN
                  <Input
                    value={pin}
                    onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    placeholder="000000"
                    className="h-14 max-w-56 text-center font-mono text-2xl tracking-[0.4em]"
                  />
                </label>
                <Button type="submit" size="lg" className="self-start" disabled={busy || !packageId || !isValidPin(pin)}>
                  <PackageCheck /> Validar e entregar
                </Button>
              </form>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="manual">
          <Card>
            <CardHeader>
              <CardTitle>Retirada com conferência presencial</CardTitle>
              <CardDescription>
                Para quem não tem smartphone nem PIN. Confira um documento com foto e registre como a identidade foi verificada. Esta operação fica registrada em seu nome.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form
                className="flex flex-col gap-4"
                onSubmit={(e) => {
                  e.preventDefault()
                  const parsed = manualPickupSchema.safeParse({ deliveredToName: manualName, note: manualNote })
                  if (!parsed.success) {
                    setManualErrors(Object.fromEntries(parsed.error.issues.map((i) => [String(i.path[0]), i.message])))
                    return
                  }
                  setManualErrors({})
                  void run(() =>
                    api.confirmPickup(condominium.id, {
                      method: 'MANUAL',
                      packageId,
                      deliveredToName: parsed.data.deliveredToName,
                      note: parsed.data.note,
                    }),
                  )
                }}
              >
                {packageSelect}
                {selected && (
                  <p className="text-sm text-muted-foreground">
                    Destinatário: <strong className="text-foreground">{selected.recipient_name}</strong> · {unitLabel(selected.building?.name, selected.unit?.identifier)}
                  </p>
                )}
                <label className="flex flex-col gap-1.5 text-sm font-semibold">
                  Nome de quem está retirando
                  <Input value={manualName} onChange={(e) => setManualName(e.target.value)} className="h-12" aria-invalid={Boolean(manualErrors.deliveredToName)} />
                  {manualErrors.deliveredToName && <span className="text-xs text-destructive">{manualErrors.deliveredToName}</span>}
                </label>
                <label className="flex flex-col gap-1.5 text-sm font-semibold">
                  Como a identidade foi conferida
                  <Textarea
                    value={manualNote}
                    onChange={(e) => setManualNote(e.target.value)}
                    rows={2}
                    maxLength={500}
                    placeholder="Ex.: RG conferido presencialmente; morador reconhecido pela portaria"
                    aria-invalid={Boolean(manualErrors.note)}
                  />
                  {manualErrors.note && <span className="text-xs text-destructive">{manualErrors.note}</span>}
                </label>
                <Button type="submit" size="lg" className="self-start" disabled={busy || !packageId}>
                  <PackageCheck /> Registrar retirada
                </Button>
              </form>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </>
  )
}
