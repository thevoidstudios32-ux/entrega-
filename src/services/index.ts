import { isPreviewAllowed } from '@/lib/env'
import { supabase } from '@/lib/supabase'
import type { EntregaiApi } from './api'
import { previewApi } from './preview-api'
import { createSupabaseApi } from './supabase-api'

/** Implementação ativa: Supabase real ou, sem configuração em DEV, a prévia. */
export const api: EntregaiApi | null = supabase ? createSupabaseApi(supabase) : isPreviewAllowed ? previewApi : null

export { ApiError, PreviewModeError } from './api'
export type { EntregaiApi, PackageFilters, ConfirmPickupParams, ResidentInput } from './api'
