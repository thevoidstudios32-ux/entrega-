import { useId } from 'react'
import { cn } from '@/lib/utils'
import {
  BOX_LEFT_PATH,
  BOX_RIGHT_PATH,
  BOX_TOP_PATH,
  HORIZONTAL_WIDTH,
  PIN_PATH,
  RING_BACK_PATH,
  RING_FRONT_PATH,
  RING_TRANSFORM,
  RING_WIDTH,
  TAGLINE_PATH,
  WORDMARK_ACCENT_PATH,
  WORDMARK_PATH,
} from './brand-geometry'

export type LogoTone = 'light' | 'dark' | 'mono'

const TONES = {
  light: { pin: '#103C30', faces: ['#FFFFFF', '#F6F2E8', '#D9D1BC'], edge: '#103C30', ring: '#E8AE1C', text: '#103C30', accent: '#E8AE1C' },
  dark: { pin: '#FFFFFF', faces: ['#FFFFFF', '#E9E4D6', '#CFC8B4'], edge: '#103C30', ring: '#F6C744', text: '#FFFFFF', accent: '#F6C744' },
} as const

const BOX = [BOX_TOP_PATH, BOX_LEFT_PATH, BOX_RIGHT_PATH]

function Ring({ d, color }: { d: string; color: string }) {
  return <path d={d} transform={RING_TRANSFORM} fill="none" stroke={color} strokeWidth={RING_WIDTH} strokeLinecap="round" />
}

function SymbolPaths({ tone, maskId }: { tone: LogoTone; maskId: string }) {
  if (tone === 'mono') {
    return (
      <>
        <defs>
          <mask id={`${maskId}a`} maskUnits="userSpaceOnUse" x="-8" y="-8" width="80" height="80">
            <rect x="-8" y="-8" width="80" height="80" fill="#fff" />
            <path d={RING_FRONT_PATH} transform={RING_TRANSFORM} fill="none" stroke="#000" strokeWidth={RING_WIDTH + 3.4} strokeLinecap="round" />
            <path d="M23.5 22L32 26.5L40.5 22M32 26.5L32 36" fill="none" stroke="#000" strokeWidth={1.4} strokeLinejoin="round" />
          </mask>
          <mask id={`${maskId}b`} maskUnits="userSpaceOnUse" x="-8" y="-8" width="80" height="80">
            <rect x="-8" y="-8" width="80" height="80" fill="#fff" />
            <circle cx="32" cy="26" r="12.5" fill="#000" />
          </mask>
        </defs>
        <g mask={`url(#${maskId}b)`}>
          <Ring d={RING_BACK_PATH} color="currentColor" />
        </g>
        <g mask={`url(#${maskId}a)`}>
          <path d={PIN_PATH} fill="currentColor" fillRule="evenodd" />
          <path d={BOX.join('')} fill="currentColor" />
        </g>
        <Ring d={RING_FRONT_PATH} color="currentColor" />
      </>
    )
  }
  const t = TONES[tone]
  return (
    <>
      <Ring d={RING_BACK_PATH} color={t.ring} />
      <path d={PIN_PATH} fill={t.pin} fillRule="evenodd" />
      {BOX.map((d, i) => (
        <path key={d} d={d} fill={t.faces[i]} stroke={t.edge} strokeWidth={1.3} strokeLinejoin="round" />
      ))}
      <Ring d={RING_FRONT_PATH} color={t.ring} />
    </>
  )
}

interface LogoProps {
  tone?: LogoTone
  className?: string
  title?: string
}

/** Símbolo isolado do entregaí (marcador vazado + caixa + anel em órbita). */
export function BrandSymbol({ tone = 'light', className, title = 'entregaí' }: LogoProps) {
  const id = useId()
  return (
    <svg viewBox="0 0 64 64" role="img" aria-label={title} className={cn('shrink-0', className)}>
      <SymbolPaths tone={tone} maskId={`m${id.replace(/:/g, '')}`} />
    </svg>
  )
}

/** Logo horizontal: símbolo + wordmark "entregaí" (contornos vetoriais), com slogan opcional. */
export function Logo({ tone = 'light', className, title = 'entregaí', tagline = false }: LogoProps & { tagline?: boolean }) {
  const id = useId()
  const text = tone === 'mono' ? 'currentColor' : TONES[tone].text
  const accent = tone === 'mono' ? 'currentColor' : TONES[tone].accent
  return (
    <svg viewBox={`0 0 ${HORIZONTAL_WIDTH} ${tagline ? 68 : 64}`} role="img" aria-label={title} className={cn('shrink-0', className)}>
      <SymbolPaths tone={tone} maskId={`m${id.replace(/:/g, '')}`} />
      <path d={WORDMARK_PATH} fill={text} />
      <path d={WORDMARK_ACCENT_PATH} fill={accent} />
      {tagline && <path d={TAGLINE_PATH} fill={text} />}
    </svg>
  )
}
