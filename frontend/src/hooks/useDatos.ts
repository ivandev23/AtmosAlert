import type { ActividadId, RespuestaMejorDia, Ubicacion, Unidad } from '../types'
import { getAlertas, getAlertasDestacadas, getLluvia, getMejorDia, getPronostico } from '../services/api'
import { request } from '../services/http'
import { useFetch } from './useFetch'

const clave = (u: Ubicacion) => `${u.lat.toFixed(3)},${u.lon.toFixed(3)}`

export const usePronostico = (u: Ubicacion) => useFetch(`p:${clave(u)}`, (s) => getPronostico(u, s))

export const useLluvia = (u: Ubicacion) => useFetch(`l:${clave(u)}`, (s) => getLluvia(u, s))

const INTERVALO_ALERTAS_MS = 120_000

export const useAlertas = (u: Ubicacion) =>
  useFetch(`a:${clave(u)}`, (s) => getAlertas(u, s), { intervaloMs: INTERVALO_ALERTAS_MS })

export const useAlertasDestacadas = (limite = 12) =>
  useFetch(`ad:v2:${limite}`, (s) => getAlertasDestacadas(limite, s), { intervaloMs: INTERVALO_ALERTAS_MS })

export interface OpcionesMejorDia {
  unidad?: Unidad
  favoritoId?: string
}

export const useMejorDia = (u: Ubicacion, actividad: ActividadId, opciones: OpcionesMejorDia = {}) => {
  const unidad = opciones.unidad ?? 'C'
  const favoritoId = opciones.favoritoId
  const key = favoritoId
    ? `m:fav:${favoritoId}:${actividad}:${unidad}`
    : `m:${clave(u)}:${actividad}:${unidad}`

  return useFetch(key, (s) =>
    favoritoId
      ? request<RespuestaMejorDia>(
          `/api/favoritos/${favoritoId}/mejor-dia?actividad=${actividad}&unidad=${unidad.toLowerCase()}`,
          { signal: s },
        )
      : getMejorDia(u, actividad, unidad, s),
  )
}
