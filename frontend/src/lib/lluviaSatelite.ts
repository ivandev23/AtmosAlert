import L from 'leaflet'
import { MMH_MINIMO, SATELITE_ZOOM_NATIVO, getPaleta, mmhADbz, urlSatelite } from './satelite'

/**
 * Capa de lluvia satelital (NASA GPM IMERG) dibujada en canvas para que se vea como el radar:
 *
 * 1. Se lee cada píxel del mosaico original y se convierte a mm/h con la paleta oficial.
 * 2. Se suavizan los VALORES (no la imagen): las celdas de ~10 km pasan a ser contornos
 *    continuos, pero el borde de la lluvia queda nítido porque se colorea después.
 * 3. Se interpola bilinealmente al tamaño de pantalla (sirve igual con zoom 2 o 11).
 * 4. Se pinta con la misma paleta del radar NOAA (mm/h → dBZ con Marshall-Palmer).
 *
 * Los mosaicos originales ya decodificados se guardan en memoria y se reutilizan entre
 * zooms, cuadros vecinos y copias del mundo.
 */

const TAM = 256

/** Paleta de nowCOAST para `conus_base_reflectivity_mosaic` (dBZ → color), desde el umbral visible. */
const PALETA_DBZ: [number, string][] = [
  [5, '#777777'], [6, '#599494'], [8, '#3BB1B1'], [9, '#1DCECE'], [10, '#00ECEC'], [11, '#00D9EE'],
  [13, '#00C6F1'], [14, '#00B3F3'], [15, '#01A0F6'], [16, '#0078F6'], [18, '#0050F6'], [19, '#0028F6'],
  [20, '#0000F6'], [21, '#003FB8'], [23, '#007F7B'], [24, '#00BF3D'], [25, '#00FF00'], [26, '#00F100'],
  [28, '#00E300'], [29, '#00D500'], [30, '#00C800'], [31, '#00BA00'], [33, '#00AC00'], [34, '#009E00'],
  [35, '#009000'], [36, '#3FAB00'], [38, '#7FC700'], [39, '#BFE300'], [40, '#FFFF00'], [41, '#F9EF00'],
  [43, '#F3DF00'], [44, '#EDCF00'], [45, '#E7C000'], [46, '#EDB400'], [48, '#F3A800'], [49, '#F99C00'],
  [50, '#FF9000'], [51, '#FF6C00'], [53, '#FF4800'], [54, '#FF2400'], [55, '#FF0000'], [56, '#F60000'],
  [58, '#ED0000'], [59, '#E40000'], [60, '#DC0000'], [61, '#D50000'], [63, '#CE0000'], [64, '#C70000'],
  [65, '#C00000'], [66, '#CF003F'], [68, '#DF007F'], [69, '#EF00BF'], [70, '#FF00FF'], [71, '#E515F1'],
  [73, '#CC2AE4'], [74, '#B23FD6'], [75, '#9955C9'], [76, '#747BCE'], [78, '#4FA1D4'], [79, '#2AC7DA'],
  [80, '#05EDE0'],
]

/** Tabla dBZ (en pasos de 0.25, de 0 a 80) → color RGB empaquetado. */
const PASOS_DBZ = 4
const COLORES_DBZ = (() => {
  const tabla = new Uint32Array(80 * PASOS_DBZ + 1)
  for (let i = 0; i < tabla.length; i++) {
    const dbz = i / PASOS_DBZ
    let elegido = PALETA_DBZ[0][1]
    for (const [d, c] of PALETA_DBZ) if (dbz >= d) elegido = c
    const n = Number.parseInt(elegido.slice(1), 16)
    tabla[i] = n
  }
  return tabla
})()

// ---------- Decodificación de mosaicos originales ----------

let tablaColores: Promise<Map<number, number>> | null = null
const cercanos = new Map<number, number>()

/** rgb empaquetado → mm/h, a partir de la paleta oficial de NASA. */
function getTablaColores(): Promise<Map<number, number>> {
  tablaColores ??= getPaleta().then((p) => new Map(p.map((c) => [(c.r << 16) | (c.g << 8) | c.b, c.mmh])))
  return tablaColores
}

function mmhDeColor(tabla: Map<number, number>, rgb: number): number {
  const exacto = tabla.get(rgb)
  if (exacto !== undefined) return exacto
  const cache = cercanos.get(rgb)
  if (cache !== undefined) return cache
  // Color no exacto (bordes): se busca el más parecido de la paleta.
  const r = rgb >> 16
  const g = (rgb >> 8) & 255
  const b = rgb & 255
  let mejor = 0
  let dist = Infinity
  for (const [k, v] of tabla) {
    const d = ((k >> 16) - r) ** 2 + (((k >> 8) & 255) - g) ** 2 + ((k & 255) - b) ** 2
    if (d < dist) {
      dist = d
      mejor = v
    }
  }
  cercanos.set(rgb, mejor)
  return mejor
}

const MAX_ORIGINALES = 300
const originales = new Map<string, Promise<Float32Array | null>>()

/** Valores (mm/h) de un mosaico original de 256×256; null si no existe o falló. */
function getOriginal(tiempo: string, z: number, x: number, y: number): Promise<Float32Array | null> {
  const n = 2 ** z
  if (y < 0 || y >= n) return Promise.resolve(null)
  const xw = ((x % n) + n) % n
  const clave = `${tiempo}/${z}/${xw}/${y}`
  const guardado = originales.get(clave)
  if (guardado) {
    // Se renueva su lugar para que sea lo último en descartarse.
    originales.delete(clave)
    originales.set(clave, guardado)
    return guardado
  }

  const url = urlSatelite(tiempo).replace('{z}', String(z)).replace('{y}', String(y)).replace('{x}', String(xw))
  const promesa = (async () => {
    const [tabla, res] = await Promise.all([getTablaColores(), fetch(url)])
    if (!res.ok) return null
    const imagen = await createImageBitmap(await res.blob())
    const lienzo = new OffscreenCanvas(TAM, TAM)
    const ctx = lienzo.getContext('2d', { willReadFrequently: true })!
    ctx.drawImage(imagen, 0, 0, TAM, TAM)
    imagen.close()
    const px = ctx.getImageData(0, 0, TAM, TAM).data
    const valores = new Float32Array(TAM * TAM)
    for (let i = 0; i < valores.length; i++) {
      const o = i * 4
      if (px[o + 3] < 128) continue
      valores[i] = mmhDeColor(tabla, (px[o] << 16) | (px[o + 1] << 8) | px[o + 2])
    }
    return valores
  })().catch(() => {
    originales.delete(clave)
    return null
  })

  originales.set(clave, promesa)
  if (originales.size > MAX_ORIGINALES) originales.delete(originales.keys().next().value!)
  return promesa
}

// ---------- Suavizado y dibujo ----------

/** Radio de suavizado en píxeles del mosaico original: ~0.6 celdas de 0.1° de IMERG. */
function radioSuavizado(zFuente: number): number {
  const celda = (TAM * 2 ** zFuente) / 3600
  return Math.round(celda * 0.6)
}

/** Desenfoque de caja separable (dos pasadas ≈ gaussiano) sobre una matriz de valores. */
function suavizar(v: Float32Array, ancho: number, alto: number, radio: number) {
  if (radio < 1) return
  const tmp = new Float32Array(v.length)
  const ventana = radio * 2 + 1
  for (let pasada = 0; pasada < 2; pasada++) {
    for (let y = 0; y < alto; y++) {
      const fila = y * ancho
      let suma = 0
      for (let x = -radio; x <= radio; x++) suma += v[fila + Math.min(ancho - 1, Math.max(0, x))]
      for (let x = 0; x < ancho; x++) {
        tmp[fila + x] = suma / ventana
        suma += v[fila + Math.min(ancho - 1, x + radio + 1)] - v[fila + Math.max(0, x - radio)]
      }
    }
    for (let x = 0; x < ancho; x++) {
      let suma = 0
      for (let y = -radio; y <= radio; y++) suma += tmp[Math.min(alto - 1, Math.max(0, y)) * ancho + x]
      for (let y = 0; y < alto; y++) {
        v[y * ancho + x] = suma / ventana
        suma += tmp[Math.min(alto - 1, y + radio + 1) * ancho + x] - tmp[Math.max(0, y - radio) * ancho + x]
      }
    }
  }
}

async function dibujarMosaico(tiempo: string, coords: L.Coords, lienzo: HTMLCanvasElement) {
  // En vistas globales (zoom ≤ 3) los mosaicos de NASA vienen reducidos sin promediar y se ven
  // granulados: se usa un nivel más de detalle y se promedia al bajarlo de tamaño.
  const zFuente = coords.z <= 3 ? coords.z + 1 : Math.min(coords.z, SATELITE_ZOOM_NATIVO)
  const escala = 2 ** (coords.z - zFuente)
  const lado = TAM / escala
  // Origen del mosaico pedido en píxeles globales del zoom original.
  const ox = (coords.x * TAM) / escala
  const oy = (coords.y * TAM) / escala
  const radio = escala < 1 ? Math.max(1, radioSuavizado(zFuente)) : radioSuavizado(zFuente)
  const margen = radio * 2 + 2
  const x0 = Math.floor(ox) - margen
  const y0 = Math.floor(oy) - margen
  const ancho = Math.ceil(lado) + margen * 2 + 1
  const alto = ancho

  // Junta los mosaicos originales que cubren la región (con margen para no marcar bordes).
  const tx0 = Math.floor(x0 / TAM)
  const ty0 = Math.floor(y0 / TAM)
  const tx1 = Math.floor((x0 + ancho - 1) / TAM)
  const ty1 = Math.floor((y0 + alto - 1) / TAM)
  const pedidos: Promise<[number, number, Float32Array | null]>[] = []
  for (let ty = ty0; ty <= ty1; ty++)
    for (let tx = tx0; tx <= tx1; tx++)
      pedidos.push(getOriginal(tiempo, zFuente, tx, ty).then((v) => [tx, ty, v]))
  const fuentes = await Promise.all(pedidos)

  const v = new Float32Array(ancho * alto)
  let hayLluvia = false
  for (const [tx, ty, datos] of fuentes) {
    if (!datos) continue
    const desdeX = Math.max(x0, tx * TAM)
    const hastaX = Math.min(x0 + ancho, (tx + 1) * TAM)
    const desdeY = Math.max(y0, ty * TAM)
    const hastaY = Math.min(y0 + alto, (ty + 1) * TAM)
    for (let gy = desdeY; gy < hastaY; gy++) {
      const filaFuente = (gy - ty * TAM) * TAM - tx * TAM
      const filaDestino = (gy - y0) * ancho - x0
      for (let gx = desdeX; gx < hastaX; gx++) {
        const valor = datos[filaFuente + gx]
        v[filaDestino + gx] = valor
        if (valor > 0) hayLluvia = true
      }
    }
  }

  const dpr = Math.min(window.devicePixelRatio || 1, 2)
  const salida = Math.round(TAM * dpr)
  lienzo.width = salida
  lienzo.height = salida
  lienzo.style.width = `${TAM}px`
  lienzo.style.height = `${TAM}px`
  if (!hayLluvia) return

  suavizar(v, ancho, alto, radio)

  const ctx = lienzo.getContext('2d')!
  const imagen = ctx.createImageData(salida, salida)
  const px = imagen.data
  const paso = lado / salida
  for (let j = 0; j < salida; j++) {
    // Centro del píxel de salida en coordenadas de la matriz (centros de celda en +0.5).
    const sy = oy + (j + 0.5) * paso - y0 - 0.5
    const yA = Math.floor(sy)
    const fy = sy - yA
    const filaA = yA * ancho
    const filaB = filaA + ancho
    for (let i = 0; i < salida; i++) {
      const sx = ox + (i + 0.5) * paso - x0 - 0.5
      const xA = Math.floor(sx)
      const fx = sx - xA
      const mmh =
        (v[filaA + xA] * (1 - fx) + v[filaA + xA + 1] * fx) * (1 - fy)
        + (v[filaB + xA] * (1 - fx) + v[filaB + xA + 1] * fx) * fy
      // Borde suave de ~1 px alrededor del umbral para que no quede dentado.
      const alfa = Math.min(1, Math.max(0, (mmh - MMH_MINIMO * 0.7) / (MMH_MINIMO * 0.6)))
      if (alfa === 0) continue
      const dbz = Math.min(80, Math.max(0, mmhADbz(Math.max(mmh, MMH_MINIMO))))
      const color = COLORES_DBZ[Math.round(dbz * PASOS_DBZ)]
      const o = (j * salida + i) * 4
      px[o] = color >> 16
      px[o + 1] = (color >> 8) & 255
      px[o + 2] = color & 255
      px[o + 3] = Math.round(alfa * 255)
    }
  }
  ctx.putImageData(imagen, 0, 0)
}

export class CapaLluviaSatelite extends L.GridLayer {
  private readonly tiempo: string

  constructor(tiempo: string, opciones?: L.GridLayerOptions) {
    super({ tileSize: TAM, updateWhenZooming: false, keepBuffer: 1, ...opciones })
    this.tiempo = tiempo
  }

  protected createTile(coords: L.Coords, listo: L.DoneCallback): HTMLElement {
    const lienzo = document.createElement('canvas')
    dibujarMosaico(this.tiempo, coords, lienzo)
      .then(() => listo(undefined, lienzo))
      .catch((e: unknown) => listo(e instanceof Error ? e : new Error(String(e)), lienzo))
    return lienzo
  }
}
