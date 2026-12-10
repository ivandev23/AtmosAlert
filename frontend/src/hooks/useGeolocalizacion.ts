import { useCallback, useEffect, useRef, useState } from 'react'
import type { Ubicacion } from '../types'
import { getLugarReverso } from '../services/api'

export function useGeolocalizacion(onUbicacion: (u: Ubicacion) => void) {
  const [buscando, setBuscando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const ctrlRef = useRef<AbortController | null>(null)

  useEffect(() => () => ctrlRef.current?.abort(), [])

  const pedir = useCallback(() => {
    if (!('geolocation' in navigator)) {
      setError('Tu navegador no permite obtener la ubicación.')
      return
    }
    ctrlRef.current?.abort()
    setBuscando(true)
    setError(null)
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Math.round(pos.coords.latitude * 1000) / 1000
        const lon = Math.round(pos.coords.longitude * 1000) / 1000
        const coordsNombre = `Tu ubicación (${lat.toFixed(2)}, ${lon.toFixed(2)})`

        onUbicacion({ id: 'mi-ubicacion', nombre: 'Identificando tu ubicación…', lat, lon })

        const ctrl = new AbortController()
        ctrlRef.current = ctrl
        getLugarReverso(lat, lon, ctrl.signal)
          .then((res) => {
            if (ctrl.signal.aborted) return
            setBuscando(false)
            if (res.encontrado && res.nombre) {
              onUbicacion({
                id: 'mi-ubicacion',
                nombre: res.nombre,
                region: res.region || undefined,
                pais: res.pais || undefined,
                codigoPais: res.codigoPais || undefined,
                lat,
                lon,
              })
            } else {
              onUbicacion({ id: 'mi-ubicacion', nombre: coordsNombre, lat, lon })
            }
          })
          .catch((err: unknown) => {
            if (err instanceof DOMException && err.name === 'AbortError') return
            setBuscando(false)
            onUbicacion({ id: 'mi-ubicacion', nombre: coordsNombre, lat, lon })
          })
      },
      (e) => {
        setBuscando(false)
        if (e.code === e.PERMISSION_DENIED) {
          setError('Permiso de ubicación denegado. Actívalo en el candado de la barra de direcciones o elige una ciudad.')
        } else if (e.code === e.TIMEOUT) {
          setError('La ubicación tardó demasiado en responder. Inténtalo de nuevo o elige una ciudad.')
        } else {
          setError(
            'Tu dispositivo no pudo determinar la ubicación (el servicio de ubicación del sistema o del navegador está desactivado o no disponible). Elige una ciudad.',
          )
        }
      },
      { timeout: 20_000, maximumAge: 300_000, enableHighAccuracy: false },
    )
  }, [onUbicacion])

  return { pedir, buscando, error }
}
