import { Link } from 'react-router'
import { BrandSymbol } from '@/components/brand/logo'
import { Button } from '@/components/ui/button'

export default function NotFoundPage() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-4 px-6 text-center">
      <BrandSymbol className="size-16" />
      <h1 className="text-2xl font-extrabold">Página não encontrada</h1>
      <p className="max-w-sm text-sm text-muted-foreground">Esse endereço não chegou ao destino. Confira o link ou volte para o início.</p>
      <Button asChild>
        <Link to="/">Ir para o início</Link>
      </Button>
    </div>
  )
}
