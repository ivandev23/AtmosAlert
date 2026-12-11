import { useCallback, useEffect, useState } from 'react'

export type Estado<T> =
  | { status: 'loading' }
  | { status: 'error'; message: string; httpStatus?: number }
  | { status: 'ready'; data: T }

/**
 * Ejecuta `fetcher` cada vez que cambia `key`. Mientras `key` no coincide con el último
 * resultado, el estado derivado es "loading" (sin setState síncrono dentro del efecto).
 */
export function useFetch<T>(
  key: string | null,
  fetcher: (signal: AbortSignal) => Promise<T>,
): { estado: Estado<T>; reintentar: () => void } {
  const [intento, setIntento] = useState(0)
  const [resultado, setResultado] = useState<{ key: string; estado: Estado<T> } | null>(null)
  const claveActual = key === null ? null : `${key}#${intento}`

  useEffect(() => {
    if (claveActual === null) return
    const ctrl = new AbortController()
    fetcher(ctrl.signal)
      .then((data) => setResultado({ key: claveActual, estado: { status: 'ready', data } }))
      .catch((e: unknown) => {
        if (ctrl.signal.aborted) return
        const message = e instanceof Error ? e.message : 'Error desconocido'
        const httpStatus =
          e && typeof e === 'object' && 'status' in e && typeof (e as { status: unknown }).status === 'number'
            ? (e as { status: number }).status
            : undefined
        setResultado({ key: claveActual, estado: { status: 'error', message, httpStatus } })
      })
    return () => ctrl.abort()
    // fetcher cambia en cada render; la identidad de la consulta es `key`.
    // oxlint-disable-next-line react/exhaustive-deps
  }, [claveActual])

  const reintentar = useCallback(() => setIntento((n) => n + 1), [])
  const estado: Estado<T> =
    resultado && resultado.key === claveActual ? resultado.estado : { status: 'loading' }
  return { estado, reintentar }
}
