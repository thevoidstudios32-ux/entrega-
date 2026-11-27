import { useCallback, useEffect, useState } from 'react'

export interface QueryState<T> {
  data: T | undefined
  error: Error | null
  loading: boolean
  reload: () => void
}

interface Snapshot<T> {
  key: string | null
  data: T | undefined
  error: Error | null
}

/**
 * Busca assíncrona simples com descarte de respostas obsoletas.
 * `deps` (valores serializáveis, como ids e filtros) definem quando refazer a busca.
 * Mantém o último dado exibido enquanto recarrega, evitando "piscadas".
 */
export function useQuery<T>(fetcher: () => Promise<T>, deps: readonly unknown[]): QueryState<T> {
  const [nonce, setNonce] = useState(0)
  const key = JSON.stringify([deps, nonce])
  const [snap, setSnap] = useState<Snapshot<T>>({ key: null, data: undefined, error: null })

  useEffect(() => {
    let active = true
    fetcher().then(
      (data) => active && setSnap({ key, data, error: null }),
      (e: unknown) => active && setSnap((s) => ({ key, data: s.data, error: e instanceof Error ? e : new Error(String(e)) })),
    )
    return () => {
      active = false
    }
    // O fetcher é recriado a cada render; a busca é controlada pela chave derivada de deps.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  const reload = useCallback(() => setNonce((n) => n + 1), [])
  return { data: snap.data, error: snap.key === key ? snap.error : null, loading: snap.key !== key, reload }
}
