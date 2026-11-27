/**
 * Aplica a política de retenção (LGPD): expira códigos, anonimiza encomendas
 * finalizadas fora do prazo, remove notificações antigas e apaga do Storage
 * as fotos das encomendas anonimizadas.
 *
 * Segredos: ENTREGAI_CRON_SECRET. Acionar diariamente com x-cron-secret.
 */
import { createClient } from 'npm:@supabase/supabase-js@2.119.2'
import { checkCronSecret, json, requireEnv } from '../_shared/cron-auth.ts'

const BUCKET = 'package-photos'

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ error: 'Método não permitido' }, 405)
  const denied = checkCronSecret(req)
  if (denied) return denied

  const supabase = createClient(requireEnv('SUPABASE_URL'), requireEnv('SUPABASE_SERVICE_ROLE_KEY'), {
    auth: { persistSession: false },
  })

  const { data, error } = await supabase.rpc('run_retention')
  if (error) return json({ error: error.message }, 500)

  const paths = ((data ?? []) as { photo_path: string | null }[]).map((r) => r.photo_path).filter((p): p is string => Boolean(p))
  let removed = 0
  const errors: string[] = []
  for (let i = 0; i < paths.length; i += 100) {
    const chunk = paths.slice(i, i + 100)
    const { error: rmError } = await supabase.storage.from(BUCKET).remove(chunk)
    if (rmError) errors.push(rmError.message)
    else removed += chunk.length
  }
  return json({ anonymizedPhotos: paths.length, removed, errors })
})
