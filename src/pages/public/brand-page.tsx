import { Link } from 'react-router'
import { ArrowLeft, Download } from 'lucide-react'
import { BrandSymbol, Logo } from '@/components/brand/logo'
import { Card } from '@/components/ui/card'
import appIcon from '@/assets/brand/entregai-app-icon.svg'
import appIconYellow from '@/assets/brand/entregai-app-icon-yellow.svg'
import tagline from '@/assets/brand/entregai-logo-tagline.svg'
import taglineDark from '@/assets/brand/entregai-logo-tagline-dark.svg'
import horizontal from '@/assets/brand/entregai-logo-horizontal.svg'
import horizontalDark from '@/assets/brand/entregai-logo-horizontal-dark.svg'
import horizontalMono from '@/assets/brand/entregai-logo-horizontal-mono.svg'
import symbol from '@/assets/brand/entregai-symbol.svg'
import symbolDark from '@/assets/brand/entregai-symbol-dark.svg'
import symbolMono from '@/assets/brand/entregai-symbol-mono.svg'
import favicon from '@/assets/brand/favicon.svg'

const COLORS = [
  { name: 'Verde profundo', hex: '#103C30', text: 'text-white' },
  { name: 'Verde principal', hex: '#167B54', text: 'text-white' },
  { name: 'Amarelo', hex: '#F6C744', text: 'text-brand-graphite' },
  { name: 'Creme', hex: '#F6F2E8', text: 'text-brand-graphite' },
  { name: 'Branco', hex: '#FFFFFF', text: 'text-brand-graphite' },
  { name: 'Grafite', hex: '#252B29', text: 'text-white' },
]

const FILES = [
  { label: 'Logo horizontal', href: horizontal, file: 'entregai-logo-horizontal.svg' },
  { label: 'Logo horizontal · fundo escuro', href: horizontalDark, file: 'entregai-logo-horizontal-dark.svg' },
  { label: 'Logo horizontal · monocromático', href: horizontalMono, file: 'entregai-logo-horizontal-mono.svg' },
  { label: 'Símbolo', href: symbol, file: 'entregai-symbol.svg' },
  { label: 'Símbolo · fundo escuro', href: symbolDark, file: 'entregai-symbol-dark.svg' },
  { label: 'Símbolo · monocromático', href: symbolMono, file: 'entregai-symbol-mono.svg' },
  { label: 'Logo com slogan', href: tagline, file: 'entregai-logo-tagline.svg' },
  { label: 'Logo com slogan · fundo escuro', href: taglineDark, file: 'entregai-logo-tagline-dark.svg' },
  { label: 'Ícone de aplicativo', href: appIcon, file: 'entregai-app-icon.svg' },
  { label: 'Ícone de aplicativo · amarelo', href: appIconYellow, file: 'entregai-app-icon-yellow.svg' },
  { label: 'Favicon', href: favicon, file: 'favicon.svg' },
]

function Tile({ label, dark, children }: { label: string; dark?: boolean; children: React.ReactNode }) {
  return (
    <Card className="overflow-hidden">
      <div className={`flex h-40 items-center justify-center p-6 ${dark ? 'bg-brand-deep' : 'bg-brand-cream'}`}>{children}</div>
      <p className="border-t px-4 py-2.5 text-sm font-semibold">{label}</p>
    </Card>
  )
}

export default function BrandPage() {
  return (
    <div className="min-h-dvh bg-background px-4 py-10 sm:px-8">
      <div className="mx-auto max-w-5xl">
        <Link to="/" className="mb-6 inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline">
          <ArrowLeft className="size-4" /> Voltar
        </Link>
        <h1 className="text-3xl font-extrabold tracking-tight text-brand-deep">Identidade visual</h1>
        <p className="mt-2 max-w-2xl text-muted-foreground">
          O símbolo do <strong>entregaí</strong> representa o <em>ponto de chegada</em>: um marcador de localização vazado com uma caixa
          isométrica no centro e um anel amarelo em órbita, que indica circulação e chegada. A escrita da marca é sempre em minúsculas: <strong>entregaí</strong>.
        </p>

        <h2 className="mt-10 mb-4 text-lg font-extrabold">Versões</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Tile label="Horizontal · fundo claro"><Logo className="h-14 w-auto" /></Tile>
          <Tile label="Horizontal · fundo escuro" dark><Logo tone="dark" className="h-14 w-auto" /></Tile>
          <Tile label="Horizontal · monocromático"><Logo tone="mono" className="h-14 w-auto text-brand-graphite" /></Tile>
          <Tile label="Símbolo · fundo claro"><BrandSymbol className="size-24" /></Tile>
          <Tile label="Símbolo · fundo escuro" dark><BrandSymbol tone="dark" className="size-24" /></Tile>
          <Tile label="Com slogan · fundo escuro" dark><Logo tone="dark" tagline className="h-16 w-auto" /></Tile>
          <Tile label="Ícone de aplicativo"><img src={appIcon} alt="Ícone do aplicativo entregaí" className="size-24" /></Tile>
          <Tile label="Ícone de aplicativo · amarelo"><img src={appIconYellow} alt="Ícone amarelo do aplicativo entregaí" className="size-24" /></Tile>
        </div>

        <h2 className="mt-10 mb-4 text-lg font-extrabold">Tamanhos reduzidos</h2>
        <Card className="flex flex-wrap items-end gap-8 p-6">
          {[16, 24, 32, 48].map((s) => (
            <div key={s} className="flex flex-col items-center gap-2">
              <img src={favicon} alt="" width={s} height={s} />
              <span className="text-xs text-muted-foreground">{s}px</span>
            </div>
          ))}
          <div className="flex flex-col items-center gap-2">
            <Logo className="h-6 w-auto" />
            <span className="text-xs text-muted-foreground">24px de altura</span>
          </div>
        </Card>

        <h2 className="mt-10 mb-4 text-lg font-extrabold">Paleta</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {COLORS.map((c) => (
            <div key={c.hex} className={`flex h-28 flex-col justify-end rounded-xl border p-3 ${c.text}`} style={{ background: c.hex }}>
              <span className="text-sm font-bold">{c.name}</span>
              <span className="font-mono text-xs opacity-80">{c.hex}</span>
            </div>
          ))}
        </div>

        <h2 className="mt-10 mb-4 text-lg font-extrabold">Tipografia</h2>
        <Card className="p-6">
          <p className="text-sm text-muted-foreground">
            Marca: Poppins ExtraBold Italic (wordmark) e Poppins SemiBold (slogan), convertidas em contornos. Interface: Nunito (arredondada e legível).
          </p>
          <p className="mt-3 text-4xl font-extrabold text-brand-deep">Chegou. Organizou. Retirou.</p>
          <p className="mt-2 text-base">Texto corrido em Nunito para interfaces operacionais.</p>
        </Card>

        <h2 className="mt-10 mb-4 text-lg font-extrabold">Arquivos SVG editáveis</h2>
        <Card className="divide-y">
          {FILES.map((f) => (
            <a key={f.file} href={f.href} download={f.file} className="flex items-center justify-between gap-3 px-4 py-3 text-sm hover:bg-muted/60">
              <span className="font-semibold">{f.label}</span>
              <span className="inline-flex items-center gap-1.5 font-mono text-xs text-muted-foreground">
                {f.file} <Download className="size-4" aria-hidden />
              </span>
            </a>
          ))}
        </Card>
      </div>
    </div>
  )
}
