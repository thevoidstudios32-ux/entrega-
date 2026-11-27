/** Configuração pública do frontend. Apenas chaves PUBLICÁVEIS. */
export const env = {
  supabaseUrl: (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() ?? '',
  supabaseAnonKey: (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() ?? '',
} as const

export const isSupabaseConfigured = Boolean(env.supabaseUrl && env.supabaseAnonKey)

/**
 * O modo prévia permite navegar pela interface com DADOS DEMONSTRATIVOS quando
 * o Supabase não está configurado. Fica desabilitado em builds de produção,
 * a menos que VITE_ENABLE_PREVIEW=true seja definido explicitamente.
 */
export const isPreviewAllowed =
  !isSupabaseConfigured && (import.meta.env.DEV || import.meta.env.VITE_ENABLE_PREVIEW === 'true')
