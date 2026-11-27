import type { AppRole } from '@/types/domain'

export const ROLE_LABEL: Readonly<Record<AppRole, string>> = {
  SUPERADMIN: 'Administração da plataforma',
  ADMIN: 'Administração',
  RECEPTIONIST: 'Portaria',
  RESIDENT: 'Morador',
}

/** Área inicial de cada papel. */
export const ROLE_HOME: Readonly<Record<AppRole, string>> = {
  SUPERADMIN: '/admin/condominios',
  ADMIN: '/admin',
  RECEPTIONIST: '/portaria',
  RESIDENT: '/morador',
}

/** Papéis que podem acessar cada área. */
export const AREA_ROLES = {
  admin: ['ADMIN', 'SUPERADMIN'],
  reception: ['RECEPTIONIST', 'ADMIN'],
  resident: ['RESIDENT'],
} as const satisfies Record<string, readonly AppRole[]>

export type Area = keyof typeof AREA_ROLES
