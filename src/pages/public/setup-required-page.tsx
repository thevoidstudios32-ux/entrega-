import { Database, Terminal } from 'lucide-react'
import { Logo } from '@/components/brand/logo'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

/** Exibida em produção quando o Supabase não está configurado. */
export default function SetupRequiredPage() {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-secondary px-4 py-10">
      <Card className="w-full max-w-lg">
        <CardHeader className="gap-4">
          <Logo className="h-9 w-auto self-start" />
          <CardTitle className="flex items-center gap-2 text-xl">
            <Database className="size-5 text-primary" aria-hidden /> Configuração pendente
          </CardTitle>
          <CardDescription>
            O entregaí precisa de um projeto Supabase para funcionar. Defina as variáveis públicas abaixo em <code>.env.local</code> e reinicie a aplicação.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <pre className="flex items-start gap-2 overflow-x-auto rounded-lg bg-brand-graphite p-4 text-xs text-brand-cream">
            <Terminal className="mt-0.5 size-4 shrink-0 text-brand-yellow" aria-hidden />
            {`VITE_SUPABASE_URL=https://<projeto>.supabase.co\nVITE_SUPABASE_ANON_KEY=<chave pública>`}
          </pre>
          <p className="mt-3 text-xs text-muted-foreground">Nunca use a chave service_role no frontend. Veja docs/configuracao.md.</p>
        </CardContent>
      </Card>
    </div>
  )
}
