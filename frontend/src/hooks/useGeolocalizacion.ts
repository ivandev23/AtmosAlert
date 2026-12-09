import { useCallback, useState } from 'react'
import type { Ubicacion } from '../types'

export function useGeolocalizacion(onUbicacion: (u: Ubicacion) => void) {
  const [buscando, setBuscando] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const pedir = useCallback(() => {
    if (!('geolocation' in navigator)) {
      setError('Tu navegador no permite obtener la ubicación.')
      return
    }
    setBuscando(true)
    setError(null)
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setBuscando(false)
        onUbicacion({
          id: 'mi-ubicacion',
          nombre: 'Tu ubicación',
          lat: Math.round(pos.coords.latitude * 1000) / 1000,
          lon: Math.round(pos.coords.longitude * 1000) / 1000,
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
