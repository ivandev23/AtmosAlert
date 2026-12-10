import type { ActividadId, Ubicacion } from '../types'
import { getAlertas, getLluvia, getMejorDia, getPronostico } from '../services/api'
import { useFetch } from './useFetch'

const clave = (u: Ubicacion) => `${u.lat.toFixed(3)},${u.lon.toFixed(3)}`

export const usePronostico = (u: Ubicacion) => useFetch(`p:${clave(u)}`, (s) => getPronostico(u, s))

export const useLluvia = (u: Ubicacion) => useFetch(`l:${clave(u)}`, (s) => getLluvia(u, s))

export const useAlertas = (u: Ubicacion) => useFetch(`a:${clave(u)}`, (s) => getAlertas(u, s))

export const useMejorDia = (u: Ubicacion, actividad: ActividadId) =>
  useFetch(`m:${clave(u)}:${actividad}`, (s) => getMejorDia(u, actividad, s))
