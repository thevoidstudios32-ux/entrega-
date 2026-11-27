import { useEffect, useRef, useState } from 'react'
import { Camera, CameraOff } from 'lucide-react'
import { Button } from '@/components/ui/button'

// API nativa (Chrome/Edge/Android). Não está em todos os navegadores.
interface DetectedBarcode {
  rawValue: string
}
interface BarcodeDetectorLike {
  detect(source: CanvasImageSource): Promise<DetectedBarcode[]>
}
type BarcodeDetectorCtor = new (opts: { formats: string[] }) => BarcodeDetectorLike

function getDetectorCtor(): BarcodeDetectorCtor | null {
  const ctor = (globalThis as { BarcodeDetector?: BarcodeDetectorCtor }).BarcodeDetector
  return typeof ctor === 'function' ? ctor : null
}

/** Leitura de QR Code pela câmera. Sem suporte, orienta usar leitor USB ou digitação. */
export function QrScanner({ onResult }: { onResult: (raw: string) => void }) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const [active, setActive] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const supported = getDetectorCtor() !== null && typeof navigator !== 'undefined' && Boolean(navigator.mediaDevices?.getUserMedia)

  useEffect(() => {
    if (!active) return
    const Ctor = getDetectorCtor()
    if (!Ctor) return
    let stream: MediaStream | null = null
    let timer: ReturnType<typeof setInterval> | undefined
    let stopped = false
    const detector = new Ctor({ formats: ['qr_code'] })

    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: 'environment' }, audio: false })
      .then(async (s) => {
        if (stopped) return s.getTracks().forEach((t) => t.stop())
        stream = s
        const video = videoRef.current
        if (!video) return
        video.srcObject = s
        await video.play()
        timer = setInterval(async () => {
          try {
            const codes = await detector.detect(video)
            const first = codes[0]
            if (first?.rawValue) {
              setActive(false)
              onResult(first.rawValue)
            }
          } catch {
            /* quadro ainda não disponível */
          }
        }, 300)
      })
      .catch(() => {
        setError('Não foi possível acessar a câmera. Verifique a permissão do navegador.')
        setActive(false)
      })

    return () => {
      stopped = true
      if (timer) clearInterval(timer)
      stream?.getTracks().forEach((t) => t.stop())
    }
  }, [active, onResult])

  if (!supported) {
    return (
      <p className="rounded-lg bg-muted px-3 py-2 text-sm text-muted-foreground">
        A leitura pela câmera não é suportada neste navegador. Use um leitor de QR Code USB (ele digita no campo abaixo) ou digite o código.
      </p>
    )
  }

  return (
    <div className="flex flex-col gap-3">
      {active && (
        <div className="relative overflow-hidden rounded-xl bg-black">
          <video ref={videoRef} className="aspect-video w-full object-cover" muted playsInline />
          <div aria-hidden className="pointer-events-none absolute inset-0 m-auto size-48 rounded-2xl border-4 border-brand-yellow/90" />
        </div>
      )}
      <Button type="button" variant={active ? 'outline' : 'secondary'} size="lg" onClick={() => setActive((v) => !v)}>
        {active ? <CameraOff /> : <Camera />} {active ? 'Parar câmera' : 'Ler QR Code com a câmera'}
      </Button>
      {error && <p className="text-sm font-semibold text-destructive">{error}</p>}
    </div>
  )
}
