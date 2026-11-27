import { ImageOff } from 'lucide-react'
import { Skeleton } from '@/components/ui/skeleton'
import { useApi } from '@/hooks/use-api'
import { useQuery } from '@/hooks/use-query'

/** Foto privada: carregada por URL assinada temporária (5 min). */
export function PackagePhoto({ path, alt }: { path: string | null; alt: string }) {
  const api = useApi()
  const url = useQuery(() => (path ? api.getPhotoUrl(path) : Promise.resolve(null)), [path])
  if (url.loading) return <Skeleton className="aspect-[4/3] w-full rounded-xl" />
  if (!url.data)
    return (
      <div className="flex aspect-[4/3] w-full flex-col items-center justify-center gap-2 rounded-xl border border-dashed bg-muted/50 text-sm text-muted-foreground">
        <ImageOff className="size-6" aria-hidden />
        {path ? 'Foto indisponível' : 'Sem fotografia'}
      </div>
    )
  return <img src={url.data} alt={alt} className="aspect-[4/3] w-full rounded-xl border object-cover" loading="lazy" />
}
