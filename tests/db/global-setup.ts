/**
 * Sobe um PostgreSQL temporário, aplica o stub do Supabase e TODAS as
 * migrations de supabase/migrations em ordem. Disponibiliza a URL via inject().
 *
 * Alternativa: defina TEST_DATABASE_URL apontando para um servidor Postgres
 * (superusuário) — será criado um banco descartável nele.
 */
import { execFileSync } from 'node:child_process'
import { chmodSync, existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import pg from 'pg'
import type { TestProject } from 'vitest/node'

declare module 'vitest' {
  export interface ProvidedContext {
    dbUrl: string
  }
}

const ROOT = resolve(import.meta.dirname, '..', '..')
const MIGRATIONS = join(ROOT, 'supabase', 'migrations')

function findPgBin(): string {
  try {
    return execFileSync('pg_config', ['--bindir']).toString().trim()
  } catch {
    const base = '/usr/lib/postgresql'
    if (existsSync(base)) {
      const versions = readdirSync(base).sort((a, b) => Number(b) - Number(a))
      for (const v of versions) {
        const dir = join(base, v, 'bin')
        if (existsSync(join(dir, 'initdb'))) return dir
      }
    }
  }
  throw new Error('PostgreSQL não encontrado. Instale o PostgreSQL 15+ ou defina TEST_DATABASE_URL.')
}

function run(bin: string, args: string[], asPostgres: boolean): void {
  const isRoot = typeof process.getuid === 'function' && process.getuid() === 0
  if (asPostgres && isRoot) execFileSync('runuser', ['-u', 'postgres', '--', bin, ...args], { stdio: 'pipe' })
  else execFileSync(bin, args, { stdio: 'pipe' })
}

async function applySchema(url: string): Promise<void> {
  const client = new pg.Client({ connectionString: url })
  await client.connect()
  try {
    await client.query(readFileSync(join(import.meta.dirname, 'supabase-stub.sql'), 'utf8'))
    const files = readdirSync(MIGRATIONS).filter((f) => f.endsWith('.sql')).sort()
    for (const file of files) {
      try {
        await client.query(readFileSync(join(MIGRATIONS, file), 'utf8'))
      } catch (error) {
        throw new Error(`Falha ao aplicar ${file}: ${(error as Error).message}`, { cause: error })
      }
    }
  } finally {
    await client.end()
  }
}

export default async function setup(project: TestProject) {
  const dbName = `entregai_test_${Date.now()}`
  let teardown: () => Promise<void>
  let url: string

  if (process.env.TEST_DATABASE_URL) {
    const admin = new pg.Client({ connectionString: process.env.TEST_DATABASE_URL })
    await admin.connect()
    await admin.query(`create database ${dbName}`)
    await admin.end()
    const u = new URL(process.env.TEST_DATABASE_URL)
    u.pathname = `/${dbName}`
    url = u.toString()
    teardown = async () => {
      const c = new pg.Client({ connectionString: process.env.TEST_DATABASE_URL })
      await c.connect()
      await c.query(`drop database if exists ${dbName} with (force)`)
      await c.end()
    }
  } else {
    const bin = findPgBin()
    const dir = mkdtempSync(join(tmpdir(), 'entregai-pg-'))
    chmodSync(dir, 0o777)
    const data = join(dir, 'data')
    const port = 54000 + Math.floor(Math.random() * 900)
    const isRoot = typeof process.getuid === 'function' && process.getuid() === 0
    if (isRoot) execFileSync('chown', ['postgres', dir])
    run(join(bin, 'initdb'), ['-D', data, '-U', 'postgres', '-A', 'trust', '--no-sync', '-E', 'UTF8', '--locale=C'], true)
    run(
      join(bin, 'pg_ctl'),
      ['-D', data, '-l', join(dir, 'pg.log'), '-w', '-o', `-p ${port} -k ${dir} -c listen_addresses=127.0.0.1 -c fsync=off`, 'start'],
      true,
    )
    const admin = new pg.Client({ host: '127.0.0.1', port, user: 'postgres', database: 'postgres' })
    await admin.connect()
    await admin.query(`create database ${dbName}`)
    await admin.end()
    url = `postgres://postgres@127.0.0.1:${port}/${dbName}`
    teardown = async () => {
      try {
        run(join(bin, 'pg_ctl'), ['-D', data, '-m', 'immediate', 'stop'], true)
      } finally {
        rmSync(dir, { recursive: true, force: true })
      }
    }
  }

  await applySchema(url)
  project.provide('dbUrl', url)
  return teardown
}
