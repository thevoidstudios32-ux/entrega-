import type { LucideIcon } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/lib/utils'

export function StatCard({
  label,
  value,
  icon: Icon,
  tone = 'default',
  hint,
}: {
  label: string
  value: number | undefined
  icon: LucideIcon
  tone?: 'default' | 'accent' | 'danger' | 'info'
  hint?: string
}) {
  const toneClass = {
    default: 'bg-primary/10 text-primary',
    accent: 'bg-accent/25 text-[#7a5a00]',
    danger: 'bg-destructive/10 text-destructive',
    info: 'bg-info/10 text-info',
  }[tone]
  return (
    <Card className="flex items-start gap-4 p-5">
      <span className={cn('flex size-11 shrink-0 items-center justify-center rounded-xl', toneClass)}>
        <Icon className="size-5" aria-hidden />
      </span>
      <div className="min-w-0">
        <p className="text-sm font-semibold text-muted-foreground">{label}</p>
        {value === undefined ? (
          <Skeleton className="mt-1 h-8 w-14" />
        ) : (
          <p className="text-3xl font-extrabold tabular-nums tracking-tight">{value}</p>
        )}
        {hint && <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p>}
      </div>
    </Card>
  )
}
