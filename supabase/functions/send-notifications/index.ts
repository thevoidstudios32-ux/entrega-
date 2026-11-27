/**
 * Envia notificações por E-MAIL pendentes (notification_logs.channel = EMAIL).
 *
 * Provedor: Resend (https://resend.com). Requer os segredos:
 *   RESEND_API_KEY, ENTREGAI_EMAIL_FROM (ex.: "entregaí <avisos@seudominio.com.br>")
 *   ENTREGAI_CRON_SECRET
 * Sem provedor configurado, NADA é enviado e a fila permanece PENDING
 * (não há simulação de envio).
 *
 * Acionamento: agendamento (pg_cron + pg_net, ou cron externo) com
 *   POST /functions/v1/send-notifications  e cabeçalho x-cron-secret.
 */
import { createClient } from 'npm:@supabase/supabase-js@2.119.2'
import { checkCronSecret, json, requireEnv } from '../_shared/cron-auth.ts'

const BATCH = 50
const MAX_ATTEMPTS = 5

interface PendingRow {
  id: string
  title: string
  body: string
  attempts: number
  resident: { email: string | null; full_name: string } | null
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)
}

function renderHtml(title: string, body: string): string {
  return `<!doctype html><html lang="pt-BR"><body style="margin:0;background:#F6F2E8;font-family:Arial,sans-serif;color:#252B29">
  <div style="max-width:520px;margin:24px auto;background:#fff;border-radius:12px;overflow:hidden;border:1px solid #E5E0D3">
    <div style="background:#103C30;padding:18px 24px;color:#F6F2E8;font-size:20px;font-weight:bold">entrega<span style="color:#F6C744">í</span></div>
    <div style="padding:24px"><h1 style="font-size:18px;margin:0 0 12px">${escapeHtml(title)}</h1>
    <p style="font-size:15px;line-height:1.5;margin:0">${escapeHtml(body)}</p></div>
    <div style="padding:12px 24px;font-size:12px;color:#5F6A66;border-top:1px solid #E5E0D3">Mensagem automática do entregaí. Não responda.</div>
  </div></body></html>`
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ error: 'Método não permitido' }, 405)
  const denied = checkCronSecret(req)
  if (denied) return denied

  const apiKey = Deno.env.get('RESEND_API_KEY')
  const from = Deno.env.get('ENTREGAI_EMAIL_FROM')
  if (!apiKey || !from) {
    return json({ sent: 0, skipped: 'Provedor de e-mail não configurado (RESEND_API_KEY / ENTREGAI_EMAIL_FROM).' }, 200)
  }

  const supabase = createClient(requireEnv('SUPABASE_URL'), requireEnv('SUPABASE_SERVICE_ROLE_KEY'), {
    auth: { persistSession: false },
  })

  const { data, error } = await supabase
    .from('notification_logs')
    .select('id, title, body, attempts, resident:unit_residents(email, full_name)')
    .eq('channel', 'EMAIL')
    .eq('status', 'PENDING')
    .lt('attempts', MAX_ATTEMPTS)
    .order('created_at')
    .limit(BATCH)
    .overrideTypes<PendingRow[], { merge: false }>()
  if (error) return json({ error: error.message }, 500)

  let sent = 0
  let failed = 0
  for (const row of data ?? []) {
    const to = row.resident?.email
    if (!to) {
      await supabase.rpc('mark_notification_result', { p_id: row.id, p_status: 'SKIPPED', p_error: 'Destinatário sem e-mail' })
      continue
    }
    try {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ from, to: [to], subject: row.title, html: renderHtml(row.title, row.body), text: row.body }),
      })
      const payload = (await res.json().catch(() => ({}))) as { id?: string; message?: string }
      if (!res.ok) throw new Error(payload.message ?? `HTTP ${res.status}`)
      await supabase.rpc('mark_notification_result', {
        p_id: row.id, p_status: 'SENT', p_provider: 'resend', p_provider_message_id: payload.id ?? null,
      })
      sent++
    } catch (e) {
      const last = row.attempts + 1 >= MAX_ATTEMPTS
      await supabase.rpc('mark_notification_result', {
        p_id: row.id, p_status: last ? 'FAILED' : 'PENDING', p_provider: 'resend', p_error: (e as Error).message,
      })
      failed++
    }
  }
  return json({ processed: data?.length ?? 0, sent, failed })
})
