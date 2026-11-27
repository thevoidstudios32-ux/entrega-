import { api, type EntregaiApi } from '@/services'

/** Retorna a API ativa. A aplicação só renderiza rotas internas quando ela existe. */
export function useApi(): EntregaiApi {
  if (!api) throw new Error('API indisponível: Supabase não configurado')
  return api
}
