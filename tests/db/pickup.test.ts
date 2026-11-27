import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { buildWorld, receivePackage, type World } from './fixtures'
import { asAdmin, asUser, createPool } from './helpers'

const db = createPool()
let w: World
beforeAll(async () => {
  w = await buildWorld(db)
})
afterAll(() => db.end())

interface Issued { authorization_id: string; token: string; pin: string; expires_at: Date }
interface Result { ok: boolean; reason?: string; remaining_attempts?: number; package_id?: string }

const newPackage = () =>
  receivePackage(db, w.users.receptionistA, { condo: w.condoA, building: w.buildingA, unit: w.unitA101, resident: w.residentA1Row })

const issue = async (user: string, pkg: string, ttl: number | null = null) =>
  (await asUser<Issued>(db, user, `select * from public.create_pickup_authorization($1, null, null, $2)`, [pkg, ttl])).rows[0]!

const confirm = async (user: string, condo: string, method: string, opts: { token?: string; pkg?: string; pin?: string; name?: string; note?: string }) =>
  (await asUser<{ r: Result }>(db, user, `select public.confirm_pickup($1, $2, $3, $4, $5, $6, $7) as r`, [
    condo, method, opts.token ?? null, opts.pkg ?? null, opts.pin ?? null, opts.name ?? null, opts.note ?? null,
  ])).rows[0]!.r

describe('emissão de códigos', () => {
  it('morador gera QR (256 bits) e PIN de 6 dígitos; banco guarda apenas hashes', async () => {
    const p = await newPackage()
    const c = await issue(w.users.residentA1, p.id)
    expect(c.token).toMatch(/^[0-9a-f]{64}$/)
    expect(c.pin).toMatch(/^[0-9]{6}$/)
    const { rows } = await asAdmin<{ dump: string }>(db, `select row_to_json(pa)::text as dump from public.pickup_authorizations pa where id = $1`, [c.authorization_id])
    expect(rows[0]!.dump).not.toContain(c.token)
    expect(rows[0]!.dump).not.toContain(`"${c.pin}"`)
  })

  it('hashes não podem ser lidos pela API', async () => {
    await expect(
      asUser(db, w.users.receptionistA, 'select token_hash from public.pickup_authorizations'),
    ).rejects.toThrow(/permission denied/)
  })

  it('vizinho e outro condomínio não geram código para a encomenda', async () => {
    const p = await newPackage()
    await expect(issue(w.users.residentA2, p.id)).rejects.toThrow(/não encontrada/)
    await expect(issue(w.users.receptionistB, p.id)).rejects.toThrow(/não encontrada/)
  })

  it('reemissão revoga o código anterior', async () => {
    const p = await newPackage()
    const first = await issue(w.users.residentA1, p.id)
    await issue(w.users.residentA1, p.id)
    const r = await confirm(w.users.receptionistA, w.condoA, 'QR_CODE', { token: first.token })
    expect(r).toMatchObject({ ok: false, reason: 'REVOKED' })
  })
})

describe('confirmação de retirada', () => {
  it('QR válido entrega a encomenda uma única vez', async () => {
    const p = await newPackage()
    const c = await issue(w.users.residentA1, p.id)
    const ok = await confirm(w.users.receptionistA, w.condoA, 'QR_CODE', { token: c.token })
    expect(ok).toMatchObject({ ok: true, package_id: p.id })
    const { rows } = await asAdmin<{ status: string; delivered_by: string; pickup_method: string }>(
      db, 'select status, delivered_by, pickup_method from public.packages where id = $1', [p.id])
    expect(rows[0]).toEqual({ status: 'DELIVERED', delivered_by: w.users.receptionistA, pickup_method: 'QR_CODE' })
    const again = await confirm(w.users.receptionistA, w.condoA, 'QR_CODE', { token: c.token })
    expect(again).toMatchObject({ ok: false, reason: 'ALREADY_USED' })
  })

  it('QR de A não funciona na portaria de B', async () => {
    const p = await newPackage()
    const c = await issue(w.users.residentA1, p.id)
    await expect(confirm(w.users.receptionistB, w.condoA, 'QR_CODE', { token: c.token })).rejects.toThrow(/Sem permissão/)
    expect(await confirm(w.users.receptionistB, w.condoB, 'QR_CODE', { token: c.token })).toMatchObject({ ok: false, reason: 'NOT_FOUND' })
  })

  it('morador não confirma a própria retirada', async () => {
    const p = await newPackage()
    const c = await issue(w.users.residentA1, p.id)
    await expect(confirm(w.users.residentA1, w.condoA, 'QR_CODE', { token: c.token })).rejects.toThrow(/Sem permissão/)
  })

  it('PIN correto entrega; PIN errado conta tentativas e bloqueia', async () => {
    const p = await newPackage()
    const c = await issue(w.users.residentA1, p.id)
    const wrong = c.pin === '000000' ? '111111' : '000000'
    const r1 = await confirm(w.users.receptionistA, w.condoA, 'PIN', { pkg: p.id, pin: wrong })
    expect(r1).toMatchObject({ ok: false, reason: 'INVALID_PIN', remaining_attempts: 4 })
    for (let i = 0; i < 3; i++) await confirm(w.users.adminA, w.condoA, 'PIN', { pkg: p.id, pin: wrong })
    const r5 = await confirm(w.users.adminA, w.condoA, 'PIN', { pkg: p.id, pin: wrong })
    expect(r5).toMatchObject({ ok: false, reason: 'BLOCKED', remaining_attempts: 0 })
    const after = await confirm(w.users.adminA, w.condoA, 'PIN', { pkg: p.id, pin: c.pin })
    expect(after).toMatchObject({ ok: false, reason: 'BLOCKED' })

    const p2 = await newPackage()
    const c2 = await issue(w.users.residentA1, p2.id)
    expect(await confirm(w.users.adminA, w.condoA, 'PIN', { pkg: p2.id, pin: c2.pin })).toMatchObject({ ok: true })
  })

  it('código expirado é recusado', async () => {
    const p = await newPackage()
    const c = await issue(w.users.residentA1, p.id, 5)
    await asAdmin(db, `update public.pickup_authorizations set expires_at = now() - interval '1 minute', created_at = now() - interval '10 minutes' where id = $1`, [c.authorization_id])
    expect(await confirm(w.users.receptionistA, w.condoA, 'QR_CODE', { token: c.token })).toMatchObject({ ok: false, reason: 'EXPIRED' })
  })

  it('fluxo MANUAL (sem smartphone) exige nome e observação da conferência', async () => {
    const p = await newPackage()
    expect(await confirm(w.users.receptionistA, w.condoA, 'MANUAL', { pkg: p.id })).toMatchObject({ ok: false, reason: 'MANUAL_REQUIRES_NAME_AND_NOTE' })
    const ok = await confirm(w.users.receptionistA, w.condoA, 'MANUAL', { pkg: p.id, name: 'Morador A Um', note: 'RG conferido presencialmente' })
    expect(ok).toMatchObject({ ok: true })
  })

  it('bloqueia funcionário após muitas falhas (proteção contra força bruta)', async () => {
    const fake = 'f'.repeat(64)
    for (let i = 0; i < 10; i++) await confirm(w.users.receptionistA, w.condoA, 'QR_CODE', { token: fake })
    expect(await confirm(w.users.receptionistA, w.condoA, 'QR_CODE', { token: fake })).toMatchObject({ ok: false, reason: 'RATE_LIMITED' })
  })

  it('ocorrência revoga código ativo', async () => {
    const p = await newPackage()
    const c = await issue(w.users.residentA1, p.id)
    await asUser(db, w.users.adminA, `select public.change_package_status($1, 'INCIDENT', null, 'Embalagem violada')`, [p.id])
    expect(await confirm(w.users.adminA, w.condoA, 'QR_CODE', { token: c.token })).toMatchObject({ ok: false, reason: 'REVOKED' })
  })
})

describe('retenção (LGPD)', () => {
  it('anonimiza encomendas finalizadas além do prazo e devolve fotos a remover', async () => {
    const p = await receivePackage(db, w.users.adminA, {
      condo: w.condoA, building: w.buildingA, unit: w.unitA102, resident: w.residentA2Row, photo: `${w.condoA}/2025/antiga.jpg`,
    })
    await asUser(db, w.users.adminA, `select public.change_package_status($1, 'RETURNED')`, [p.id])
    const client = await db.connect()
    try {
      await client.query('begin')
      await client.query(`select set_config('entregai.maintenance', 'on', true)`)
      await client.query(`update public.packages set closed_at = now() - interval '400 days' where id = $1`, [p.id])
      await client.query('commit')
    } finally {
      client.release()
    }
    const { rows } = await asAdmin<{ photo_path: string }>(db, 'select * from private.apply_retention()')
    expect(rows.map((r) => r.photo_path)).toContain(`${w.condoA}/2025/antiga.jpg`)
    const pkg = (await asAdmin<{ recipient_name: string; photo_path: string | null; anonymized_at: Date | null }>(
      db, 'select recipient_name, photo_path, anonymized_at from public.packages where id = $1', [p.id])).rows[0]!
    expect(pkg).toMatchObject({ recipient_name: 'Dados anonimizados', photo_path: null })
    expect(pkg.anonymized_at).not.toBeNull()
  })

  it('apply_retention não é executável por usuários', async () => {
    await expect(asUser(db, w.users.adminA, 'select * from private.apply_retention()')).rejects.toThrow(/permission denied/)
  })
})
