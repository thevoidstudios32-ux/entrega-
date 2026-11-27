import pg from 'pg'
import { inject } from 'vitest'

export type Db = pg.Pool

export function createPool(): Db {
  return new pg.Pool({ connectionString: inject('dbUrl'), max: 4 })
}

/** Executa como superusuário (ignora RLS) — apenas para montar cenários. */
export async function asAdmin<T extends pg.QueryResultRow = pg.QueryResultRow>(
  db: Db,
  sql: string,
  params: unknown[] = [],
): Promise<pg.QueryResult<T>> {
  return db.query<T>(sql, params)
}

/**
 * Executa uma consulta exatamente como o PostgREST faria para um usuário
 * autenticado: papel "authenticated" + claims do JWT, dentro de uma transação.
 * userId = null simula o papel "anon".
 */
export async function asUser<T extends pg.QueryResultRow = pg.QueryResultRow>(
  db: Db,
  userId: string | null,
  sql: string,
  params: unknown[] = [],
): Promise<pg.QueryResult<T>> {
  const client = await db.connect()
  try {
    await client.query('begin')
    if (userId) {
      await client.query(`select set_config('request.jwt.claims', $1, true)`, [
        JSON.stringify({ sub: userId, role: 'authenticated' }),
      ])
      await client.query('set local role authenticated')
    } else {
      await client.query('set local role anon')
    }
    const result = await client.query<T>(sql, params)
    await client.query('commit')
    return result
  } catch (error) {
    await client.query('rollback')
    throw error
  } finally {
    client.release()
  }
}
