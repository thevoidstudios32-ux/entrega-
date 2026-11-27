import { describe, expect, it } from 'vitest'
import { loginSchema, receivePackageSchema, residentSchema, resetPasswordSchema, slugify, validatePhoto } from './validation'

const uuid = '3f2504e0-4f89-41d3-9a0c-0305e82c3301'

describe('validação', () => {
  it('login normaliza e-mail', () => {
    const r = loginSchema.parse({ email: '  Ana@Exemplo.COM ', password: '12345678' })
    expect(r.email).toBe('ana@exemplo.com')
    expect(loginSchema.safeParse({ email: 'x', password: '1' }).success).toBe(false)
  })

  it('senha nova exige letras, números e confirmação', () => {
    expect(resetPasswordSchema.safeParse({ password: 'abcdefghij', confirm: 'abcdefghij' }).success).toBe(false)
    expect(resetPasswordSchema.safeParse({ password: 'abcde12345', confirm: 'abcde1234x' }).success).toBe(false)
    expect(resetPasswordSchema.safeParse({ password: 'abcde12345', confirm: 'abcde12345' }).success).toBe(true)
  })

  it('recebimento converte opcionais vazios em null e exige unidade', () => {
    const ok = receivePackageSchema.parse({
      buildingId: uuid, unitId: uuid, recipientResidentId: null, recipientName: ' Ana ', carrier: 'Correios',
      trackingCode: '', description: '', notes: '', storageLocationId: null,
    })
    expect(ok).toMatchObject({ recipientName: 'Ana', trackingCode: null, description: null, notes: null })
    expect(receivePackageSchema.safeParse({ ...ok, unitId: '' }).success).toBe(false)
  })

  it('morador guarda apenas 4 caracteres do documento', () => {
    const base = { unitId: uuid, fullName: 'Ana Teste', email: '', phone: '', relationship: 'OWNER' as const }
    expect(residentSchema.safeParse({ ...base, documentLast4: '1234' }).success).toBe(true)
    expect(residentSchema.safeParse({ ...base, documentLast4: '123.456.789-00' }).success).toBe(false)
    expect(residentSchema.parse({ ...base, documentLast4: '' }).documentLast4).toBeNull()
  })

  it('slugify remove acentos e símbolos', () => {
    expect(slugify('Residencial São João — Torre 2')).toBe('residencial-sao-joao-torre-2')
  })

  it('valida tipo e tamanho da foto', () => {
    expect(validatePhoto(new File(['x'], 'a.gif', { type: 'image/gif' }))).toMatch(/JPG/)
    expect(validatePhoto(new File([new Uint8Array(6 * 1024 * 1024)], 'a.jpg', { type: 'image/jpeg' }))).toMatch(/5 MB/)
    expect(validatePhoto(new File(['x'], 'a.jpg', { type: 'image/jpeg' }))).toBeNull()
  })
})
