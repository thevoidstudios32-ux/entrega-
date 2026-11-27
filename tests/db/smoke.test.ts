import { afterAll, describe, expect, it } from 'vitest'
import { createPool } from './helpers'

const db = createPool()
afterAll(() => db.end())

describe('migrations', () => {
  it('criam todas as tabelas com RLS habilitado', async () => {
    const { rows } = await db.query<{ relname: string; relrowsecurity: boolean }>(
      `select c.relname, c.relrowsecurity from pg_class c
       join pg_namespace n on n.oid = c.relnamespace
       where n.nspname = 'public' and c.relkind = 'r' order by 1`,
    )
    const expected = [
      'audit_logs', 'buildings', 'condominiums', 'memberships', 'notification_logs', 'package_events',
      'package_status_transitions', 'packages', 'pickup_authorizations', 'platform_admins', 'profiles',
      'storage_locations', 'unit_residents', 'units',
    ]
    expect(rows.map((r) => r.relname)).toEqual(expected)
    expect(rows.every((r) => r.relrowsecurity)).toBe(true)
  })
})
