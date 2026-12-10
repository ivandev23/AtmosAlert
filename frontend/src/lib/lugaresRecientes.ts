import type { Ubicacion } from '../types'

const CLAVE = 'atmosalert.lugares_recientes'
const MAX_RECIENTES = 6

function esUbicacionValida(x: unknown): x is Ubicacion {
  if (typeof x !== 'object' || x === null) return false
  const u = x as Partial<Ubicacion>
  return (
    typeof u.id === 'string' &&
    typeof u.nombre === 'string' &&
    u.nombre.trim().length > 0 &&
    typeof u.lat === 'number' &&
    Number.isFinite(u.lat) &&
    typeof u.lon === 'number' &&
    Number.isFinite(u.lon)
  )
}

export function leerLugaresRecientes(): Ubicacion[] {
  try {
    const raw = window.localStorage.getItem(CLAVE)
    if (!raw) return []
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed.filter(esUbicacionValida).slice(0, MAX_RECIENTES)
  } catch {
    return []
  }
}

export function guardarLugarReciente(lugar: Ubicacion): Ubicacion[] {
  const actuales = leerLugaresRecientes()
  const clave = `${lugar.lat.toFixed(3)},${lugar.lon.toFixed(3)}`
  const filtrados = actuales.filter((u) => `${u.lat.toFixed(3)},${u.lon.toFixed(3)}` !== clave && u.id !== lugar.id)
  const nuevos = [lugar, ...filtrados].slice(0, MAX_RECIENTES)
  try {
    window.localStorage.setItem(CLAVE, JSON.stringify(nuevos))
  } catch {
    /* almacenamiento no disponible o lleno */
  }
  return nuevos
}
