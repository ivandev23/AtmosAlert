import type {
  ActividadId,
  Pronostico,
  RespuestaAlertas,
  RespuestaBusquedaLugares,
  RespuestaLluvia,
  RespuestaLugarMapa,
  RespuestaLugarReverso,
  RespuestaMejorDia,
  RespuestaNoticias,
  RespuestaCiclones,
  RespuestaViento,
  Ubicacion,
  Unidad,
} from '../types'

export class ApiError extends Error {
  status: number
  campos: Record<string, string[]>
  constructor(message: string, status: number, campos: Record<string, string[]> = {}) {
    super(message)
    this.status = status
    this.campos = campos
  }
}

async function get<T>(path: string, params: Record<string, string | number>, signal?: AbortSignal): Promise<T> {
  const qs = new URLSearchParams(Object.entries(params).map(([k, v]) => [k, String(v)]))
  let res: Response
  try {
    res = await fetch(`${path}?${qs}`, { signal })
  } catch (e) {
    if (e instanceof DOMException && e.name === 'AbortError') throw e
    throw new ApiError('No se pudo conectar con el servidor de AtmosAlert.', 0)
  }
  if (!res.ok) {
    let detalle = ''
    try {
      const body = (await res.json()) as { detail?: string; title?: string }
      detalle = body.detail ?? body.title ?? ''
    } catch {
      /* respuesta sin cuerpo JSON */
    }
    throw new ApiError(detalle || `Error ${res.status} del servidor.`, res.status)
  }
  return (await res.json()) as T
}

export async function getHealth(): Promise<{ status: string; app: string }> {
  const res = await fetch('/api/health')
  if (!res.ok) throw new Error(`Error ${res.status}`)
  return res.json()
}

export const getPronostico = (u: Ubicacion, signal?: AbortSignal) =>
  get<Pronostico>('/api/pronostico', { lat: u.lat, lon: u.lon }, signal)

export const getLluvia = (u: Ubicacion, signal?: AbortSignal) =>
  get<RespuestaLluvia>('/api/lluvia', { lat: u.lat, lon: u.lon }, signal)

export const getAlertas = (u: Ubicacion, signal?: AbortSignal) =>
  get<RespuestaAlertas>('/api/alertas', { lat: u.lat, lon: u.lon }, signal)

export const getAlertasDestacadas = (limite = 12, signal?: AbortSignal) =>
  get<RespuestaAlertas>('/api/alertas/destacadas', { limite }, signal)

export interface ParametrosNoticias {
  tema?: string
  fuente?: string
  zona?: string
  pagina?: number
  limite?: number
}

export const getNoticias = (p: ParametrosNoticias = {}, signal?: AbortSignal) => {
  const params: Record<string, string | number> = {}
  if (p.tema) params.tema = p.tema
  if (p.fuente) params.fuente = p.fuente
  if (p.zona) params.zona = p.zona
  if (p.pagina) params.pagina = p.pagina
  if (p.limite) params.limite = p.limite
  return get<RespuestaNoticias>('/api/noticias', params, signal)
}

export const getMejorDia = (u: Ubicacion, actividad: ActividadId, unidad: Unidad = 'C', signal?: AbortSignal) =>
  get<RespuestaMejorDia>('/api/mejor-dia', { lat: u.lat, lon: u.lon, actividad, unidad: unidad.toLowerCase() }, signal)

export const buscarLugares = (q: string, pais?: string, signal?: AbortSignal) =>
  get<RespuestaBusquedaLugares>('/api/lugares/buscar', pais ? { q, pais } : { q }, signal)

export const getLugarReverso = (lat: number, lon: number, signal?: AbortSignal) =>
  get<RespuestaLugarReverso>('/api/lugares/reverso', { lat, lon }, signal)

export interface AreaVisible {
  norte: number
  sur: number
  este: number
  oeste: number
}

export const getViento = (a: AreaVisible, maxPuntos: number, signal?: AbortSignal) =>
  get<RespuestaViento>('/api/mapa/viento', { ...a, maxPuntos }, signal)

export const getLugarMapa = (lat: number, lon: number, signal?: AbortSignal) =>
  get<RespuestaLugarMapa>('/api/mapa/lugar', { lat, lon }, signal)

/** En desarrollo, `?fechaCiclones=2026-10-20T12:00:00Z` en la URL simula una fecha pasada. */
export function getCiclones(signal?: AbortSignal) {
  const fecha = import.meta.env.DEV ? new URLSearchParams(window.location.search).get('fechaCiclones') : null
  return get<RespuestaCiclones>('/api/mapa/ciclones', fecha ? { fecha } : {}, signal)
}
