/**
 * Autorização de funções agendadas: exige o cabeçalho x-cron-secret igual ao
 * segredo ENTREGAI_CRON_SECRET (definido com `supabase secrets set`).
 */
export function checkCronSecret(req: Request): Response | null {
  const expected = Deno.env.get('ENTREGAI_CRON_SECRET')
  if (!expected || expected.length < 32) {
    return json({ error: 'ENTREGAI_CRON_SECRET não configurado (mínimo 32 caracteres).' }, 503)
  }
  const received = req.headers.get('x-cron-secret') ?? ''
  if (!timingSafeEqual(received, expected)) return json({ error: 'Não autorizado' }, 401)
  return null
}

function timingSafeEqual(a: string, b: string): boolean {
  const ea = new TextEncoder().encode(a)
  const eb = new TextEncoder().encode(b)
  let diff = ea.length ^ eb.length
  const len = Math.max(ea.length, eb.length)
  for (let i = 0; i < len; i++) diff |= (ea[i] ?? 0) ^ (eb[i] ?? 0)
  return diff === 0
}

export function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8' } })
}

export function requireEnv(name: string): string {
  const value = Deno.env.get(name)
  if (!value) throw new Error(`Variável de ambiente ausente: ${name}`)
  return value
}
