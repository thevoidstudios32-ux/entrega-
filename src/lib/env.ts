/**
 * Projeto Supabase padrão (produção). São valores PÚBLICOS por definição:
 * a URL e a chave publicável vão para o navegador de qualquer forma, e a
 * segurança vem do RLS. Facilita a hospedagem (Lovable/Vercel) sem variáveis.
 * Variáveis VITE_* sobrescrevem estes valores (ex.: Supabase local).
 */
const DEFAULT_SUPABASE_URL = 'https://qpwpwglhcgdqqutbhrsf.supabase.co'
const DEFAULT_SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_DmGc5ce6jzW9xoWB7cgSAQ_PcVbkG62'

const fromEnv = (v: unknown) => (typeof v === 'string' ? v.trim() : '')
const usePreview = import.meta.env.VITE_PREVIEW_MODE === 'true'

/** Configuração pública do frontend. Apenas chaves PUBLICÁVEIS. */
export const env = {
  supabaseUrl: usePreview ? '' : fromEnv(import.meta.env.VITE_SUPABASE_URL) || DEFAULT_SUPABASE_URL,
  supabaseAnonKey: usePreview ? '' : fromEnv(import.meta.env.VITE_SUPABASE_ANON_KEY) || DEFAULT_SUPABASE_PUBLISHABLE_KEY,
} as const

export const isSupabaseConfigured = Boolean(env.supabaseUrl && env.supabaseAnonKey)

/**
 * O modo prévia (DADOS DEMONSTRATIVOS) só é usado com VITE_PREVIEW_MODE=true
 * em desenvolvimento (ou com VITE_ENABLE_PREVIEW=true em build).
 */
export const isPreviewAllowed = !isSupabaseConfigured && (import.meta.env.DEV || import.meta.env.VITE_ENABLE_PREVIEW === 'true')
