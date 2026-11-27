import { useId } from 'react'
import { cn } from '@/lib/utils'
import {
  BOX_LEFT_PATH,
  BOX_RIGHT_PATH,
  BOX_TOP_PATH,
  HORIZONTAL_WIDTH,
  ORBIT_DOT,
  ORBIT_PATH,
  PIN_PATH,
  WORDMARK_ACCENT,
  WORDMARK_PATH,
} from './brand-geometry'

export type LogoTone = 'light' | 'dark' | 'mono'

const TONES = {
  light: { pin: '#167B54', faces: ['#FFFFFF', '#F6F2E8', '#DCD3BC'], edge: '#167B54', orbit: '#E8AE1C', text: '#103C30', accent: '#E8AE1C' },
  dark: { pin: '#F6F2E8', faces: ['#2BA373', '#167B54', '#0E5A3E'], edge: '#F6F2E8', orbit: '#F6C744', text: '#F6F2E8', accent: '#F6C744' },
} as const

function SymbolPaths({ tone, maskId }: { tone: LogoTone; maskId: string }) {
  if (tone === 'mono') {
    return (
      <>
        <defs>
          <mask id={maskId} maskUnits="userSpaceOnUse" x="0" y="0" width="64" height="64">
            <rect width="64" height="64" fill="#fff" />
            {[BOX_TOP_PATH, BOX_LEFT_PATH, BOX_RIGHT_PATH].map((d) => (
              <path key={d} d={d} fill="#000" stroke="#fff" strokeWidth={1.4} strokeLinejoin="round" />
            ))}
          </mask>
        </defs>
        <path d={ORBIT_PATH} fill="none" stroke="currentColor" strokeWidth={3.6} strokeLinecap="round" />
        <circle {...ORBIT_DOT} fill="currentColor" />
        <path d={PIN_PATH} fill="currentColor" mask={`url(#${maskId})`} />
      </>
    )
  }
  const t = TONES[tone]
  return (
    <>
      <path d={ORBIT_PATH} fill="none" stroke={t.orbit} strokeWidth={3.6} strokeLinecap="round" />
      <circle {...ORBIT_DOT} fill={t.orbit} />
      <path d={PIN_PATH} fill={t.pin} />
      {[BOX_TOP_PATH, BOX_LEFT_PATH, BOX_RIGHT_PATH].map((d, i) => (
        <path key={d} d={d} fill={t.faces[i]} stroke={t.edge} strokeWidth={1.4} strokeLinejoin="round" />
      ))}
    </>
  )
}

interface LogoProps {
  tone?: LogoTone
  className?: string
  title?: string
}

/** Símbolo isolado do entregaí (marcador + caixa + órbita de chegada). */
export function BrandSymbol({ tone = 'light', className, title = 'entregaí' }: LogoProps) {
  const id = useId()
  return (
    <svg viewBox="0 0 64 64" role="img" aria-label={title} className={cn('shrink-0', className)}>
      <SymbolPaths tone={tone} maskId={`m${id}`} />
    </svg>
  )
}

/** Logo horizontal: símbolo + wordmark "entregaí" (contornos vetoriais). */
export function Logo({ tone = 'light', className, title = 'entregaí' }: LogoProps) {
  const id = useId()
  const text = tone === 'mono' ? 'currentColor' : TONES[tone].text
  const accent = tone === 'mono' ? 'currentColor' : TONES[tone].accent
  const a = WORDMARK_ACCENT
  return (
    <svg viewBox={`0 0 ${HORIZONTAL_WIDTH} 64`} role="img" aria-label={title} className={cn('shrink-0', className)}>
      <SymbolPaths tone={tone} maskId={`m${id}`} />
      <path d={WORDMARK_PATH} fill={text} />
      <path d={`M${a.x1} ${a.y1}L${a.x2} ${a.y2}`} stroke={accent} strokeWidth={a.w} strokeLinecap="round" />
    </svg>
  )
}
