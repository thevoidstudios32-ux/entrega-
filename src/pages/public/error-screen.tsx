import { AlertTriangle, RotateCw } from 'lucide-react'
import { BrandSymbol } from '@/components/brand/logo'
import { Button } from '@/components/ui/button'

export function ErrorScreen({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-4 px-6 text-center">
      <BrandSymbol className="size-14" />
      <div className="flex items-center gap-2 font-bold text-destructive">
        <AlertTriangle className="size-5" aria-hidden /> Algo deu errado
      </div>
      <p className="max-w-md text-sm text-muted-foreground">{message}</p>
      {onRetry && (
        <Button variant="outline" onClick={onRetry}>
          <RotateCw /> Tentar novamente
        </Button>
      )}
    </div>
  )
}
