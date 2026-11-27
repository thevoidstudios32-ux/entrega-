import type { PackageStatus } from '@/types/database'

/**
 * Espelho das transições definidas em public.package_status_transitions.
 * A fonte da verdade é o banco; isto serve apenas para a interface
 * (mostrar/ocultar ações). O teste unitário garante a paridade com a migration.
 */
export const PACKAGE_TRANSITIONS: Readonly<Record<PackageStatus, readonly PackageStatus[]>> = {
  RECEIVED: ['STORED', 'DELIVERED', 'RETURNED', 'INCIDENT'],
  STORED: ['DELIVERED', 'RETURNED', 'INCIDENT'],
  INCIDENT: ['STORED', 'DELIVERED', 'RETURNED'],
  DELIVERED: [],
  RETURNED: [],
}

export function canTransition(from: PackageStatus, to: PackageStatus): boolean {
  return PACKAGE_TRANSITIONS[from].includes(to)
}

export function isOpenStatus(status: PackageStatus): boolean {
  return status === 'RECEIVED' || status === 'STORED' || status === 'INCIDENT'
}

export const STATUS_LABEL: Readonly<Record<PackageStatus, string>> = {
  RECEIVED: 'Recebida',
  STORED: 'Armazenada',
  DELIVERED: 'Retirada',
  RETURNED: 'Devolvida',
  INCIDENT: 'Ocorrência',
}

export const STATUS_BADGE: Readonly<Record<PackageStatus, 'accent' | 'default' | 'neutral' | 'info' | 'destructive'>> = {
  RECEIVED: 'accent',
  STORED: 'info',
  DELIVERED: 'default',
  RETURNED: 'neutral',
  INCIDENT: 'destructive',
}
