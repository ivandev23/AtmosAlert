import type { AreaVisible } from '../services/api'

/**
 * Radar de precipitación de NOAA nowCOAST (mosaico MRMS de EE. UU. continental).
 * Servicio WMS público de NOAA, sin restricciones de acceso y con CORS abierto,
 * así que el navegador lo consume directo sin pasar por el backend.
 */
export const RADAR_WMS = 'https://nowcoast.noaa.gov/geoserver/observations/weather_radar/wms'
export const RADAR_CAPA = 'conus_base_reflectivity_mosaic'
export const RADAR_FUENTE = 'Radar NOAA nowCOAST (MRMS)'
export const RADAR_ATRIBUCION = 'Radar: <a href="https://nowcoast.noaa.gov/" target="_blank" rel="noopener">NOAA nowCOAST</a>'

/** Imágenes que se usan en la animación (una cada ~4 min: ~30 min de historia). */
export const RADAR_CUADROS = 8
/** Una imagen más vieja que esto se marca como desactualizada. */
export const RADAR_VIGENCIA_MS = 15 * 60 * 1000

/** Cobertura aproximada del mosaico CONUS (sur, oeste, norte, este). */
const COBERTURA = { sur: 20, oeste: -130, norte: 55, este: -60 }

export function radarCubre(l: AreaVisible): boolean {
  return l.sur < COBERTURA.norte && l.norte > COBERTURA.sur && l.oeste < COBERTURA.este && l.este > COBERTURA.oeste
}

/** Si un punto cae dentro del mosaico de radar de NOAA. */
export function radarCubrePunto(lat: number, lonMapa: number): boolean {
  const lon = ((((lonMapa + 180) % 360) + 360) % 360) - 180
  return radarCubre({ norte: lat, sur: lat, este: lon, oeste: lon })
}

/** Horas (ISO) de las últimas imágenes disponibles, de la más vieja a la más reciente. */
export async function getTiemposRadar(signal?: AbortSignal): Promise<string[]> {
  const url = `${RADAR_WMS.replace(/wms$/, 'ows')}?service=WMS&version=1.3.0&request=GetCapabilities`
  let res: Response
  try {
    res = await fetch(url, { signal })
  } catch (e) {
    if (e instanceof DOMException && e.name === 'AbortError') throw e
    throw new Error('No se pudo conectar con el servicio de radar de NOAA.')
  }
  if (!res.ok) throw new Error(`El servicio de radar de NOAA respondió con error ${res.status}.`)

  const xml = new DOMParser().parseFromString(await res.text(), 'text/xml')
  const capa = [...xml.getElementsByTagName('Layer')].find(
    (l) => l.querySelector(':scope > Name')?.textContent === RADAR_CAPA,
  )
  const dim = capa?.querySelector(':scope > Dimension[name="time"]')?.textContent
  const tiempos = (dim ?? '').split(',').map((t) => t.trim()).filter(Boolean)
  if (tiempos.length === 0) throw new Error('NOAA no informó imágenes de radar disponibles.')
  return tiempos.slice(-RADAR_CUADROS)
}

/** Reflectividad (dBZ) en un punto para una imagen dada; null si no hay eco. */
export async function getValorRadar(lat: number, lonMapa: number, tiempo: string, signal?: AbortSignal): Promise<number | null> {
  const lon = ((((lonMapa + 180) % 360) + 360) % 360) - 180
  const d = 0.01
  const qs = new URLSearchParams({
    service: 'WMS',
    version: '1.1.1',
    request: 'GetFeatureInfo',
    layers: RADAR_CAPA,
    query_layers: RADAR_CAPA,
    info_format: 'application/json',
    srs: 'EPSG:4326',
    bbox: [lon - d, lat - d, lon + d, lat + d].join(','),
    width: '3',
    height: '3',
    x: '1',
    y: '1',
    time: tiempo,
  })
  const res = await fetch(`${RADAR_WMS}?${qs}`, { signal })
  if (!res.ok) throw new Error(`El servicio de radar respondió con error ${res.status}.`)
  const body = (await res.json()) as { features?: { properties?: Record<string, unknown> }[] }
  const v = body.features?.[0]?.properties?.Band1
  return typeof v === 'number' && v > 0 && v < 255 ? v : null
}

export interface NivelRadar {
  desde: number
  etiqueta: string
  color: string
}

/** Escala simplificada de la paleta que usa nowCOAST para esta capa. */
export const LEYENDA_RADAR: NivelRadar[] = [
  { desde: 10, etiqueta: 'Llovizna', color: '#00ECEC' },
  { desde: 20, etiqueta: 'Lluvia ligera', color: '#0028F6' },
  { desde: 30, etiqueta: 'Moderada', color: '#00C800' },
  { desde: 40, etiqueta: 'Fuerte', color: '#FFFF00' },
  { desde: 50, etiqueta: 'Muy fuerte', color: '#FF9000' },
  { desde: 60, etiqueta: 'Tormenta / granizo', color: '#DC0000' },
]

export function intensidadRadar(dbz: number | null): string {
  if (dbz === null || dbz < LEYENDA_RADAR[0].desde) return 'Sin precipitación'
  return [...LEYENDA_RADAR].reverse().find((n) => dbz >= n.desde)!.etiqueta
}
