import { describe, expect, it } from 'vitest'
import { buildQrPayload, isValidPin, parseQrPayload, pickupReasonMessage } from './pickup'

const token = 'a'.repeat(32) + '0123456789abcdef0123456789abcdef'

describe('QR Code de retirada', () => {
  it('ida e volta do payload', () => {
    expect(parseQrPayload(buildQrPayload(token))).toBe(token)
  })
  it('aceita token puro (leitor USB) e normaliza maiúsculas/espaços', () => {
    expect(parseQrPayload(`  ${token.toUpperCase()} `)).toBe(token)
  })
  it('rejeita conteúdo inválido', () => {
    expect(parseQrPayload('entregai:pickup:xyz')).toBeNull()
    expect(parseQrPayload('https://exemplo.com')).toBeNull()
    expect(parseQrPayload(token.slice(1))).toBeNull()
  })
})

describe('PIN', () => {
  it('exige exatamente 6 dígitos', () => {
    expect(isValidPin('012345')).toBe(true)
    expect(isValidPin('12345')).toBe(false)
    expect(isValidPin('12a456')).toBe(false)
  })
  it('traduz motivos do servidor', () => {
    expect(pickupReasonMessage('ALREADY_USED')).toMatch(/já foi utilizado/)
    expect(pickupReasonMessage('desconhecido')).toMatch(/Não foi possível/)
  })
})
