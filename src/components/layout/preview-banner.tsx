import { FlaskConical } from 'lucide-react'
import { api } from '@/services'

/** Faixa fixa que identifica claramente o modo prévia com dados fictícios. */
export function PreviewBanner() {
  if (api?.mode !== 'preview') return null
  return (
    <div className="flex items-center justify-center gap-2 bg-accent px-4 py-1.5 text-center text-xs font-bold text-brand-graphite">
      <FlaskConical className="size-3.5 shrink-0" aria-hidden />
      <span>MODO PRÉVIA · dados demonstrativos fictícios · nenhuma ação é salva</span>
    </div>
  )
}
