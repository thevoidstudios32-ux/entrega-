import { ApiError } from './api'

interface PgLikeError {
  message?: string
  code?: string
  details?: string | null
  hint?: string | null
}

/** Traduz erros do PostgREST/Auth para mensagens em português. */
export function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error
  const e = (error ?? {}) as PgLikeError
  const msg = e.message ?? 'Erro inesperado'
  switch (e.code) {
    case '42501':
      return new ApiError(msg.includes('permission denied') ? 'Você não tem permissão para esta ação.' : msg, e.code)
    case '23505':
      return new ApiError('Já existe um registro com estes dados.', e.code)
    case '23503':
      return new ApiError('Referência inválida: verifique bloco, unidade ou local selecionados.', e.code)
    case '23514':
    case '22023':
    case 'P0002':
      return new ApiError(msg, e.code)
    case 'PGRST116':
      return new ApiError('Registro não encontrado.', e.code)
    default:
      break
  }
  if (/invalid login credentials/i.test(msg)) return new ApiError('E-mail ou senha incorretos.', 'auth')
  if (/email not confirmed/i.test(msg)) return new ApiError('Confirme seu e-mail antes de entrar.', 'auth')
  if (/rate limit|too many/i.test(msg)) return new ApiError('Muitas tentativas. Aguarde alguns minutos.', 'rate_limit')
  if (/failed to fetch|network/i.test(msg)) return new ApiError('Sem conexão com o servidor. Verifique sua internet.', 'network')
  return new ApiError(msg, e.code)
}
