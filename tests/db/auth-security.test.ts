import { randomUUID } from 'node:crypto'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { asAdmin, asUser, createPool } from './helpers'

const db = createPool()
afterAll(() => db.end())

/** Chama o hook exatamente como o Supabase Auth: papel supabase_auth_admin. */
async function attempt(userId: string, valid: boolean) {
  const client = await db.connect()
  try {
    await client.query('begin')
    await client.query('set local role supabase_auth_admin')
    const { rows } = await client.query<{ r: { decision: string; message?: string } }>(
      'select public.hook_password_verification_attempt($1) as r',
      [JSON.stringify({ user_id: userId, valid })],
    )
    await client.query('commit')
    return rows[0]!.r
  } finally {
    client.release()
  }
}

describe('bloqueio por tentativas de senha', () => {
  it('bloqueia após 5 erros, inclusive a senha correta, e libera ao expirar', async () => {
    const u = randomUUID()
    for (let i = 0; i < 4; i++) expect((await attempt(u, false)).decision).toBe('continue')
    expect(await attempt(u, false)).toMatchObject({ decision: 'reject' })
    expect(await attempt(u, true)).toMatchObject({ decision: 'reject' })
    await asAdmin(db, `update private.auth_password_attempts set locked_until = now() - interval '1 second' where user_id = $1`, [u])
    expect((await attempt(u, true)).decision).toBe('continue')
    const { rowCount } = await asAdmin(db, 'select 1 from private.auth_password_attempts where user_id = $1', [u])
    expect(rowCount).toBe(0)
  })

  it('acerto zera o contador', async () => {
    const u = randomUUID()
    for (let i = 0; i < 4; i++) await attempt(u, false)
    await attempt(u, true)
    for (let i = 0; i < 4; i++) expect((await attempt(u, false)).decision).toBe('continue')
  })

  it('usuários comuns não executam o hook', async () => {
    await expect(
      asUser(db, randomUUID(), `select public.hook_password_verification_attempt('{}'::jsonb)`),
    ).rejects.toThrow(/permission denied/)
  })
})

describe('convites de acesso', () => {
  let condo: string
  beforeAll(async () => {
    condo = (await asAdmin<{ id: string }>(db, `insert into public.condominiums (name, slug) values ('Convite', $1) returning id`, [`convite-${Date.now()}`])).rows[0]!.id
  })

  it('só concede acesso quando o e-mail é confirmado', async () => {
    const email = `convidado.${Date.now()}@teste.invalid`
    await asAdmin(db, `insert into private.access_invites (email, platform_admin) values ($1, true)`, [email])
    await asAdmin(db, `insert into private.access_invites (email, condominium_id, role) values ($1, $2, 'ADMIN')`, [email, condo])
    const id = randomUUID()
    await asAdmin(db, `insert into auth.users (id, email) values ($1, $2)`, [id, email])
    const before = await asAdmin(db, 'select 1 from public.platform_admins where user_id = $1', [id])
    expect(before.rowCount).toBe(0)

    await asAdmin(db, 'update auth.users set email_confirmed_at = now() where id = $1', [id])
    expect((await asAdmin(db, 'select 1 from public.platform_admins where user_id = $1', [id])).rowCount).toBe(1)
    expect((await asAdmin(db, `select 1 from public.memberships where user_id = $1 and condominium_id = $2 and role = 'ADMIN'`, [id, condo])).rowCount).toBe(1)
    expect((await asAdmin(db, 'select 1 from private.access_invites where email = $1 and accepted_at is null', [email])).rowCount).toBe(0)
  })
})
