import type { LluviaMapaPunto } from '../types'

export type ZonaMapaId = 'colombia' | 'latinoamerica' | 'canada' | 'eeuu'

export interface ZonaMapa {
  id: ZonaMapaId
  etiqueta: string
  limites: [[number, number], [number, number]]
}

export const ZONAS_MAPA: ZonaMapa[] = [
  { id: 'colombia', etiqueta: 'Colombia', limites: [[-4.3, -79.2], [12.7, -66.8]] },
  { id: 'latinoamerica', etiqueta: 'Latinoamérica', limites: [[-55.0, -118.0], [32.7, -34.0]] },
  { id: 'canada', etiqueta: 'Canadá', limites: [[41.7, -141.0], [72.0, -52.6]] },
  { id: 'eeuu', etiqueta: 'EE. UU.', limites: [[24.4, -125.0], [49.4, -66.9]] },
]

export const LLUVIA_MODELO_FUENTE = 'Open-Meteo'
export const LLUVIA_MODELO_ATRIBUCION =
  'Pronóstico de lluvia: <a href="https://open-meteo.com/" target="_blank" rel="noopener">Open-Meteo.com</a> (CC BY 4.0)'

/** Umbrales de intensidad en mm/h para colorear y etiquetar el pronóstico de lluvia en el mapa. */
export const UMBRALES_MAPA_LLUVIA = {
  ligeraDesdeMm: 0.1,
  moderadaDesdeMm: 2.5,
  fuerteDesdeMm: 7.6,
} as const

export interface NivelLluviaModelo {
  desde: number
  etiqueta: string
  corto: string
  color: string
  rgb: readonly [number, number, number]
}

export const LEYENDA_LLUVIA_MODELO: NivelLluviaModelo[] = [
  { desde: UMBRALES_MAPA_LLUVIA.ligeraDesdeMm, etiqueta: 'Ligera (0.1–2.5 mm/h)', corto: 'Ligera', color: '#00a6d6', rgb: [0, 166, 214] },
  { desde: UMBRALES_MAPA_LLUVIA.moderadaDesdeMm, etiqueta: 'Moderada (2.5–7.6 mm/h)', corto: 'Moderada', color: '#eab308', rgb: [234, 179, 8] },
  { desde: UMBRALES_MAPA_LLUVIA.fuerteDesdeMm, etiqueta: 'Fuerte (7.6+ mm/h)', corto: 'Fuerte', color: '#dc2626', rgb: [220, 38, 38] },
]

export function intensidadLluviaModelo(mmh: number): { etiqueta: string; color: string } {
  if (mmh < UMBRALES_MAPA_LLUVIA.ligeraDesdeMm) return { etiqueta: 'Sin lluvia', color: '#9eb1c4' }
  const nivel = [...LEYENDA_LLUVIA_MODELO].reverse().find((n) => mmh >= n.desde) ?? LEYENDA_LLUVIA_MODELO[0]
  return { etiqueta: nivel.corto, color: nivel.color }
}

interface RejillaLluvia {
  lats: number[]
  lons: number[]
  mmh: Float32Array
}

function crearRejillaLluvia(puntos: LluviaMapaPunto[]): RejillaLluvia | null {
  if (puntos.length === 0) return null
  const lats = [...new Set(puntos.map((p) => p.lat))].sort((a, b) => a - b)
  const lons = [...new Set(puntos.map((p) => p.lon))].sort((a, b) => a - b)
  const iLat = new Map(lats.map((l, i) => [l, i]))
  const iLon = new Map(lons.map((l, i) => [l, i]))
  const mmh = new Float32Array(lats.length * lons.length).fill(Number.NaN)
  for (const p of puntos) {
    mmh[iLat.get(p.lat)! * lons.length + iLon.get(p.lon)!] = p.precipitacionMmh
  }
  return { lats, lons, mmh }
}

function vecinos(arr: number[], x: number): [number, number, number] {
  const n = arr.length
  if (n === 1 || x <= arr[0]) return [0, 0, 0]
  if (x >= arr[n - 1]) return [n - 1, n - 1, 0]
  let i = 0
  while (arr[i + 1] < x) i++
  return [i, i + 1, (x - arr[i]) / (arr[i + 1] - arr[i])]
}

function interpolarMmh(r: RejillaLluvia, lat: number, lon: number): number | null {
  const [a0, a1, ta] = vecinos(r.lats, lat)
  const [o0, o1, to] = vecinos(r.lons, lon)
  const esquinas: [number, number, number][] = [
    [a0, o0, (1 - ta) * (1 - to)],
    [a0, o1, (1 - ta) * to],
    [a1, o0, ta * (1 - to)],
    [a1, o1, ta * to],
  ]
  let suma = 0
  let peso = 0
  for (const [a, o, w] of esquinas) {
    const v = r.mmh[a * r.lons.length + o]
    if (w > 0 && !Number.isNaN(v)) {
      suma += w * v
      peso += w
    }
  }
  return peso === 0 ? null : suma / peso
}

function colorMmh(mmh: number): readonly [number, number, number] {
  if (mmh >= UMBRALES_MAPA_LLUVIA.fuerteDesdeMm) return LEYENDA_LLUVIA_MODELO[2].rgb
  if (mmh >= UMBRALES_MAPA_LLUVIA.moderadaDesdeMm) return LEYENDA_LLUVIA_MODELO[1].rgb
  return LEYENDA_LLUVIA_MODELO[0].rgb
}

/** Dibuja el campo de precipitación interpolado sobre un canvas del tamaño del mapa. */
export function dibujarCapaLluviaModelo(
  canvas: HTMLCanvasElement,
  ancho: number,
  alto: number,
  puntos: LluviaMapaPunto[],
  opacidad: number,
  aLatLon: (x: number, y: number) => [number, number],
) {
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  canvas.width = ancho
  canvas.height = alto
  canvas.style.width = `${ancho}px`
  canvas.style.height = `${alto}px`
  ctx.clearRect(0, 0, ancho, alto)

  const rejilla = crearRejillaLluvia(puntos)
  if (!rejilla || ancho <= 0 || alto <= 0) return

  // Se muestrea cada 6 px y se escala suavizado: rápido en CPU y sin cuadros duros.
  const escala = 6
  const cw = Math.max(1, Math.ceil(ancho / escala))
  const ch = Math.max(1, Math.ceil(alto / escala))
  const off = new OffscreenCanvas(cw, ch)
  const octx = off.getContext('2d')!
  const img = octx.createImageData(cw, ch)
  const px = img.data

  for (let y = 0; y < ch; y++) {
    for (let x = 0; x < cw; x++) {
      const [lat, lon] = aLatLon(x * escala + escala / 2, y * escala + escala / 2)
      const mmh = interpolarMmh(rejilla, lat, lon)
      if (mmh === null || mmh < UMBRALES_MAPA_LLUVIA.ligeraDesdeMm) continue
      const [r, g, b] = colorMmh(mmh)
      const o = (y * cw + x) * 4
      px[o] = r
      px[o + 1] = g
      px[o + 2] = b
      px[o + 3] = Math.round(Math.min(1, Math.max(0.25, opacidad)) * 185)
    }
  }

  octx.putImageData(img, 0, 0)
  ctx.imageSmoothingEnabled = true
  ctx.drawImage(off, 0, 0, ancho, alto)
}
