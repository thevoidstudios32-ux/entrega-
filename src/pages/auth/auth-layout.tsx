import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { Logo } from '@/components/brand/logo'
import { PreviewBanner } from '@/components/layout/preview-banner'

/** Layout das telas de autenticação: painel da marca + formulário. */
export function AuthLayout({ title, description, children }: { title: string; description?: ReactNode; children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <PreviewBanner />
      <div className="grid flex-1 lg:grid-cols-[1.05fr_1fr]">
        <aside className="relative hidden overflow-hidden bg-sidebar p-12 text-sidebar-foreground lg:flex lg:flex-col lg:justify-between">
          <Logo tone="dark" tagline className="h-14 w-auto self-start" />
          <div className="relative z-10 max-w-md">
            <p className="text-4xl font-extrabold leading-tight text-white">
              Chegou.<br />Organizou.<br />
              <span className="text-sidebar-highlight">Retirou.</span>
            </p>
            <p className="mt-5 text-base text-sidebar-foreground/80">
              Gestão de encomendas para condomínios: recebimento com foto, localização física, aviso ao morador e retirada segura por QR Code ou PIN.
            </p>
          </div>
          <p className="text-xs text-sidebar-muted">© {new Date().getFullYear()} entregaí</p>
          {/* Órbita decorativa, eco do símbolo */}
          <svg aria-hidden viewBox="0 0 400 400" className="pointer-events-none absolute -right-28 -top-24 size-[460px] opacity-25">
            <path d="M120 30 A170 170 0 0 1 370 230" fill="none" stroke="#F6C744" strokeWidth="18" strokeLinecap="round" />
            <circle cx="345" cy="285" r="14" fill="#F6C744" />
          </svg>
        </aside>
        <main className="flex items-center justify-center bg-background px-5 py-10 sm:px-10">
          <div className="w-full max-w-sm">
            <Link to="/" className="mb-8 inline-block lg:hidden" aria-label="entregaí">
              <Logo className="h-9 w-auto" />
            </Link>
            <h1 className="text-2xl font-extrabold tracking-tight text-brand-deep">{title}</h1>
            {description && <p className="mt-1.5 text-sm text-muted-foreground">{description}</p>}
            <div className="mt-7">{children}</div>
          </div>
        </main>
      </div>
    </div>
  )
}
