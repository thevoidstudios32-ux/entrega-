import type { PickupResultReason } from '@/types/domain'

/** Prefixo do conteúdo do QR Code. O token só tem valor se validado no servidor. */
export const QR_PREFIX = 'entregai:pickup:'

export function buildQrPayload(token: string): string {
  return `${QR_PREFIX}${token}`
}

/** Extrai o token de um QR lido (aceita payload completo ou token puro). */
export function parseQrPayload(raw: string): string | null {
  const value = raw.trim().toLowerCase()
  const token = value.startsWith(QR_PREFIX) ? value.slice(QR_PREFIX.length) : value
  return /^[0-9a-f]{64}$/.test(token) ? token : null
}

export function isValidPin(pin: string): boolean {
  return /^[0-9]{6}$/.test(pin)
}

export const PICKUP_REASON_MESSAGE: Readonly<Record<PickupResultReason, string>> = {
  RATE_LIMITED: 'Muitas tentativas inválidas. Aguarde 15 minutos ou chame a administração.',
  INVALID_FORMAT: 'Código em formato inválido.',
  NOT_FOUND: 'Código não encontrado neste condomínio.',
  NO_ACTIVE_CODE: 'Esta encomenda não possui código de retirada ativo.',
  MANUAL_REQUIRES_NAME_AND_NOTE: 'Informe quem está retirando e como a identidade foi conferida.',
  INVALID_METHOD: 'Método de retirada inválido.',
  ALREADY_USED: 'Este código já foi utilizado.',
  REVOKED: 'Este código foi cancelado. Peça ao morador para gerar um novo.',
  EXPIRED: 'Código expirado. Peça ao morador para gerar um novo.',
  BLOCKED: 'Código bloqueado por excesso de tentativas. Um novo código deve ser gerado.',
  INVALID_PIN: 'PIN incorreto.',
  PACKAGE_NOT_FOUND: 'Encomenda não encontrada.',
  PACKAGE_NOT_AVAILABLE: 'Esta encomenda não está disponível para retirada.',
  NOTE_TOO_LONG: 'Observação muito longa (máx. 500 caracteres).',
}

export function pickupReasonMessage(reason: string | undefined | null): string {
  if (reason && reason in PICKUP_REASON_MESSAGE) return PICKUP_REASON_MESSAGE[reason as PickupResultReason]
  return 'Não foi possível validar a retirada.'
}
