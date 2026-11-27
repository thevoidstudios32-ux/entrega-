import { z } from 'zod'

const text = (min: number, max: number, label: string) =>
  z
    .string()
    .trim()
    .min(min, `${label}: mínimo de ${min} caracteres`)
    .max(max, `${label}: máximo de ${max} caracteres`)

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Máximo de ${max} caracteres`)
    .transform((v) => (v === '' ? null : v))
    .nullable()

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Informe um e-mail válido'),
  password: z.string().min(8, 'A senha tem no mínimo 8 caracteres'),
})
export type LoginInput = z.infer<typeof loginSchema>

export const forgotPasswordSchema = z.object({
  email: z.string().trim().toLowerCase().email('Informe um e-mail válido'),
})

export const resetPasswordSchema = z
  .object({
    password: z
      .string()
      .min(10, 'Use no mínimo 10 caracteres')
      .regex(/[A-Za-z]/, 'Inclua letras')
      .regex(/[0-9]/, 'Inclua números'),
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, { path: ['confirm'], message: 'As senhas não conferem' })

export const receivePackageSchema = z.object({
  buildingId: z.string().uuid('Selecione o bloco'),
  unitId: z.string().uuid('Selecione a unidade'),
  recipientResidentId: z.string().uuid().nullable(),
  recipientName: text(2, 120, 'Destinatário'),
  carrier: text(2, 60, 'Transportadora'),
  trackingCode: optionalText(80),
  description: optionalText(300),
  notes: optionalText(1000),
  storageLocationId: z.string().uuid().nullable(),
})
export type ReceivePackageInput = z.input<typeof receivePackageSchema>
export type ReceivePackageData = z.output<typeof receivePackageSchema>

export const buildingSchema = z.object({
  name: text(1, 60, 'Nome'),
  code: optionalText(10),
})
export const unitSchema = z.object({
  buildingId: z.string().uuid('Selecione o bloco'),
  identifier: text(1, 20, 'Identificação'),
  floor: z.union([z.coerce.number().int().min(-10).max(300), z.literal('').transform(() => null)]).nullable(),
})
export const storageLocationSchema = z.object({
  code: text(1, 20, 'Código'),
  name: text(1, 80, 'Nome'),
  description: optionalText(300),
})

export const manualPickupSchema = z.object({
  deliveredToName: text(2, 120, 'Nome de quem retira'),
  note: text(5, 500, 'Conferência de identidade'),
})

export const PHOTO_MAX_BYTES = 5 * 1024 * 1024
export const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const

export function validatePhoto(file: File): string | null {
  if (!PHOTO_TYPES.includes(file.type as (typeof PHOTO_TYPES)[number])) return 'Use foto JPG, PNG ou WEBP.'
  if (file.size > PHOTO_MAX_BYTES) return 'A foto deve ter no máximo 5 MB.'
  return null
}

export const CARRIER_SUGGESTIONS = [
  'Correios',
  'Mercado Livre',
  'Amazon',
  'Shopee',
  'Magalu',
  'Jadlog',
  'Loggi',
  'Total Express',
  'iFood / Delivery',
  'Outra',
] as const

export const residentSchema = z.object({
  unitId: z.string().uuid('Selecione a unidade'),
  fullName: text(2, 120, 'Nome'),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .transform((v) => (v === '' ? null : v))
    .pipe(z.string().email('E-mail inválido').nullable()),
  phone: optionalText(20),
  relationship: z.enum(['OWNER', 'TENANT', 'DEPENDENT', 'OTHER']),
  documentLast4: z
    .string()
    .trim()
    .transform((v) => (v === '' ? null : v))
    .pipe(z.string().regex(/^[0-9A-Za-z]{4}$/, 'Informe exatamente 4 caracteres').nullable()),
})

export const condominiumSchema = z.object({
  name: text(2, 120, 'Nome'),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'Use letras minúsculas, números e hífens')
    .max(60),
  city: optionalText(80),
  state: z
    .string()
    .trim()
    .toUpperCase()
    .transform((v) => (v === '' ? null : v))
    .pipe(z.string().regex(/^[A-Z]{2}$/, 'UF com 2 letras').nullable()),
})

export const settingsSchema = z.object({
  pickup_code_ttl_minutes: z.coerce.number().int().min(5).max(20160),
  pickup_max_attempts: z.coerce.number().int().min(1).max(20),
  retention_days_delivered: z.coerce.number().int().min(30).max(3650),
  retention_days_notifications: z.coerce.number().int().min(30).max(3650),
  email_notifications_enabled: z.boolean(),
})

export function slugify(value: string): string {
  return value
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
}
