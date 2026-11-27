import { useCallback, useState } from 'react'
import { toast } from 'sonner'

/** Executa uma ação com estado de carregamento e mensagens padronizadas. */
export function useMutation<A extends unknown[], R>(
  action: (...args: A) => Promise<R>,
  opts: { success?: string | ((r: R) => string); onSuccess?: (r: R) => void } = {},
) {
  const [pending, setPending] = useState(false)
  const run = useCallback(
    async (...args: A): Promise<R | undefined> => {
      setPending(true)
      try {
        const result = await action(...args)
        if (opts.success) toast.success(typeof opts.success === 'function' ? opts.success(result) : opts.success)
        opts.onSuccess?.(result)
        return result
      } catch (e) {
        toast.error(e instanceof Error ? e.message : 'Não foi possível concluir a ação.')
        return undefined
      } finally {
        setPending(false)
      }
    },
    [action, opts],
  )
  return { run, pending }
}
