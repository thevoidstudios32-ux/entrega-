import * as React from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils'

const alertVariants = cva('relative flex gap-3 rounded-xl border p-4 text-sm [&>svg]:size-5 [&>svg]:shrink-0', {
  variants: {
    variant: {
      default: 'bg-card',
      info: 'border-info/30 bg-info/5 text-foreground [&>svg]:text-info',
      warning: 'border-accent/60 bg-accent/10 [&>svg]:text-warning',
      destructive: 'border-destructive/40 bg-destructive/5 [&>svg]:text-destructive',
      success: 'border-primary/30 bg-primary/5 [&>svg]:text-primary',
    },
  },
  defaultVariants: { variant: 'default' },
})

export function Alert({ className, variant, ...props }: React.ComponentProps<'div'> & VariantProps<typeof alertVariants>) {
  return <div role="alert" className={cn(alertVariants({ variant }), className)} {...props} />
}
export function AlertTitle({ className, ...props }: React.ComponentProps<'p'>) {
  return <p className={cn('font-bold leading-tight', className)} {...props} />
}
export function AlertDescription({ className, ...props }: React.ComponentProps<'div'>) {
  return <div className={cn('text-muted-foreground [&_p]:leading-relaxed', className)} {...props} />
}
