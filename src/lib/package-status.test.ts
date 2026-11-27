import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import type { PackageStatus } from '@/types/database'
import { canTransition, isOpenStatus, PACKAGE_TRANSITIONS } from './package-status'

/** Lê as transições declaradas na migration (fonte da verdade). */
function transitionsFromMigration(): Set<string> {
  const sql = readFileSync(resolve(__dirname, '../../supabase/migrations/20261127000400_package_workflow.sql'), 'utf8')
  const block = sql.split('insert into public.package_status_transitions')[1]!.split(';')[0]!
  return new Set([...block.matchAll(/\('(\w+)', '(\w+)'\)/g)].map((m) => `${m[1]}->${m[2]}`))
}

describe('transições de status', () => {
  it('espelham exatamente a migration do banco', () => {
    const ui = new Set(
      (Object.entries(PACKAGE_TRANSITIONS) as [PackageStatus, readonly PackageStatus[]][]).flatMap(([from, tos]) => tos.map((to) => `${from}->${to}`)),
    )
    expect(ui).toEqual(transitionsFromMigration())
  })

  it('estados finais não têm saída', () => {
    expect(PACKAGE_TRANSITIONS.DELIVERED).toHaveLength(0)
    expect(PACKAGE_TRANSITIONS.RETURNED).toHaveLength(0)
    expect(canTransition('DELIVERED', 'STORED')).toBe(false)
  })

  it('identifica status em aberto', () => {
    expect(isOpenStatus('RECEIVED')).toBe(true)
    expect(isOpenStatus('INCIDENT')).toBe(true)
    expect(isOpenStatus('DELIVERED')).toBe(false)
  })
})
