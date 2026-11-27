import { describe, expect, it } from 'vitest'
import { formatDateTime, formatPackageNumber, formatRelative, initials, unitLabel } from './format'

describe('formatação', () => {
  it('número da encomenda', () => {
    expect(formatPackageNumber(42)).toBe('#0042')
    expect(formatPackageNumber(12345)).toBe('#12345')
  })
  it('data no fuso de São Paulo', () => {
    expect(formatDateTime('2026-11-27T15:30:00Z')).toBe('27/11/2026 às 12:30')
    expect(formatDateTime(null)).toBe('—')
  })
  it('tempo relativo', () => {
    const now = new Date('2026-11-27T12:00:00Z')
    expect(formatRelative('2026-11-27T11:55:00Z', now)).toBe('há 5 min')
    expect(formatRelative('2026-11-27T09:00:00Z', now)).toBe('há 3 h')
    expect(formatRelative('2026-11-26T12:00:00Z', now)).toBe('há 1 dia')
  })
  it('iniciais e unidade', () => {
    expect(initials('Ana Maria Exemplo')).toBe('AE')
    expect(initials('')).toBe('?')
    expect(unitLabel('Bloco A', '101')).toBe('Bloco A · 101')
    expect(unitLabel(null, null)).toBe('—')
  })
})
