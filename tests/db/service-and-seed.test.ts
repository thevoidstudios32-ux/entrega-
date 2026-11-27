import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { buildWorld, type World } from './fixtures'
import { asAdmin, asUser, createPool } from './helpers'

const db = createPool()
let w: World
beforeAll(async () => {
  w = await buildWorld(db)
})
afterAll(() => db.end())

describe('RPCs do service role', () => {
  it('não podem ser chamadas por usuários autenticados nem anônimos', async () => {
    await expect(asUser(db, w.users.superadmin, 'select * from public.run_retention()')).rejects.toThrow(/permission denied/)
    await expect(asUser(db, null, 'select * from public.run_retention()')).rejects.toThrow(/permission denied/)
    await expect(
      asUser(db, w.users.adminA, `select public.mark_notification_result(gen_random_uuid(), 'SENT')`),
    ).rejects.toThrow(/permission denied/)
  })

  it('anon não executa nenhuma RPC de negócio', async () => {
    for (const sql of [
      `select public.confirm_pickup(gen_random_uuid(), 'MANUAL')`,
      `select * from public.create_pickup_authorization(gen_random_uuid())`,
      `select public.change_package_status(gen_random_uuid(), 'STORED')`,
    ]) {
      await expect(asUser(db, null, sql)).rejects.toThrow(/permission denied/)
    }
  })
})

describe('seed de demonstração', () => {
  it('aplica sem erros e é idempotente', async () => {
    const sql = readFileSync(resolve(import.meta.dirname, '../../supabase/seed.sql'), 'utf8')
    await asAdmin(db, sql)
    await asAdmin(db, sql)
    const { rows } = await asAdmin<{ units: string; residents: string; members: string }>(
      db,
      `select (select count(*) from public.units where condominium_id = 'd1000000-0000-4000-8000-000000000001') as units,
              (select count(*) from public.unit_residents where condominium_id = 'd1000000-0000-4000-8000-000000000001') as residents,
              (select count(*) from public.memberships where condominium_id = 'd1000000-0000-4000-8000-000000000001') as members`,
    )
    expect(rows[0]).toEqual({ units: '16', residents: '2', members: '3' })
  })
})
