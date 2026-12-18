import { useCallback, useEffect, useState } from 'react'

export type Estado<T> =
  | { status: 'loading' }
  | { status: 'error'; message: string; httpStatus?: number }
  | { status: 'ready'; data: T }

export interface OpcionesFetch {
  intervaloMs?: number
}

/**
 * Ejecuta `fetcher` cada vez que cambia `key`. Mientras `key` no coincide con el último
 * resultado, el estado derivado es "loading" (sin setState síncrono dentro del efecto).
 */
export function useFetch<T>(
  key: string | null,
  fetcher: (signal: AbortSignal) => Promise<T>,
  opciones?: OpcionesFetch,
): { estado: Estado<T>; reintentar: () => void } {
  const [intento, setIntento] = useState(0)
  const [refrescoFondo, setRefrescoFondo] = useState(0)
  const [resultado, setResultado] = useState<{ baseKey: string; reqKey: string; estado: Estado<T> } | null>(null)
  const baseKey = key === null ? null : `${key}#${intento}`
  const reqKey = baseKey === null ? null : `${baseKey}@${refrescoFondo}`
  const intervaloMs = opciones?.intervaloMs

  useEffect(() => {
    if (baseKey === null || reqKey === null) return
    const ctrl = new AbortController()
    fetcher(ctrl.signal)
      .then((data) => setResultado({ baseKey, reqKey, estado: { status: 'ready', data } }))
      .catch((e: unknown) => {
        if (ctrl.signal.aborted) return
        const message = e instanceof Error ? e.message : 'Error desconocido'
        const httpStatus =
          e && typeof e === 'object' && 'status' in e && typeof (e as { status: unknown }).status === 'number'
            ? (e as { status: number }).status
            : undefined
        setResultado((prev) => {
          // En refrescos automáticos de fondo conservamos el dato previo válido si hubo uno.
          if (refrescoFondo > 0 && prev && prev.baseKey === baseKey && prev.estado.status === 'ready') {
            return prev
          }
          return { baseKey, reqKey, estado: { status: 'error', message, httpStatus } }
        })
      })
    return () => ctrl.abort()
    // fetcher cambia en cada render; la identidad de la consulta es `reqKey`.
    // oxlint-disable-next-line react/exhaustive-deps
  }, [reqKey])

  useEffect(() => {
    if (baseKey === null || !intervaloMs || intervaloMs <= 0) return
    const id = window.setInterval(() => setRefrescoFondo((n) => n + 1), intervaloMs)
    return () => window.clearInterval(id)
  }, [baseKey, intervaloMs])

  const reintentar = useCallback(() => setIntento((n) => n + 1), [])
  const estado: Estado<T> =
    resultado && resultado.baseKey === baseKey ? resultado.estado : { status: 'loading' }
  return { estado, reintentar }
}
