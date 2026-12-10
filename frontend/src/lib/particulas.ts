import type { VientoPunto } from '../types'

/**
 * Motor de partículas de viento sobre un canvas.
 *
 * Optimización:
 * - La cuadrícula del backend se convierte una sola vez, por cada movimiento del mapa,
 *   en un campo de velocidades en píxeles (una celda cada `celda` px). En cada cuadro
 *   las partículas solo leen ese campo: no se proyectan coordenadas por cuadro.
 * - Las posiciones viven en Float32Array y se dibujan agrupadas por color: un trazo
 *   por color y cuadro, no uno por partícula.
 * - La estela se logra desvaneciendo el cuadro anterior, sin guardar historial.
 */

/** Píxeles por cuadro por cada km/h (solo visual). */
const FACTOR_VELOCIDAD = 0.025
const EDAD_MAXIMA = 90
const DESVANECER = 0.94
const PX2_POR_PARTICULA = 650
const MIN_PARTICULAS = 150
const MAX_PARTICULAS = 3000

export interface Rejilla {
  lats: number[]
  lons: number[]
  /** Componente este (km/h) por celda; NaN si no hay dato. */
  u: Float32Array
  /** Componente norte (km/h) por celda; NaN si no hay dato. */
  v: Float32Array
}

export function crearRejilla(puntos: VientoPunto[]): Rejilla | null {
  if (puntos.length === 0) return null
  const lats = [...new Set(puntos.map((p) => p.lat))].sort((a, b) => a - b)
  const lons = [...new Set(puntos.map((p) => p.lon))].sort((a, b) => a - b)
  const iLat = new Map(lats.map((l, i) => [l, i]))
  const iLon = new Map(lons.map((l, i) => [l, i]))
  const u = new Float32Array(lats.length * lons.length).fill(Number.NaN)
  const v = new Float32Array(lats.length * lons.length).fill(Number.NaN)
  for (const p of puntos) {
    // La dirección meteorológica es de dónde viene: el vector apunta al lado contrario.
    const rad = (p.direccionGrados * Math.PI) / 180
    const k = iLat.get(p.lat)! * lons.length + iLon.get(p.lon)!
    u[k] = -p.velocidadKmh * Math.sin(rad)
    v[k] = -p.velocidadKmh * Math.cos(rad)
  }
  return { lats, lons, u, v }
}

/** Índices vecinos y fracción entre ellos; fuera del rango se usa el borde. */
function vecinos(arr: number[], x: number): [number, number, number] {
  const n = arr.length
  if (n === 1 || x <= arr[0]) return [0, 0, 0]
  if (x >= arr[n - 1]) return [n - 1, n - 1, 0]
  let i = 0
  while (arr[i + 1] < x) i++
  return [i, i + 1, (x - arr[i]) / (arr[i + 1] - arr[i])]
}

/** Interpolación bilineal; ignora las esquinas sin dato. */
export function interpolar(r: Rejilla, lat: number, lon: number): [number, number] | null {
  const [a0, a1, ta] = vecinos(r.lats, lat)
  const [o0, o1, to] = vecinos(r.lons, lon)
  const esquinas: [number, number, number][] = [
    [a0, o0, (1 - ta) * (1 - to)],
    [a0, o1, (1 - ta) * to],
    [a1, o0, ta * (1 - to)],
    [a1, o1, ta * to],
  ]
  let su = 0
  let sv = 0
  let sw = 0
  for (const [a, o, w] of esquinas) {
    const k = a * r.lons.length + o
    if (w > 0 && !Number.isNaN(r.u[k])) {
      su += w * r.u[k]
      sv += w * r.v[k]
      sw += w
    }
  }
  return sw === 0 ? null : [su / sw, sv / sw]
}

export interface Campo {
  cols: number
  filas: number
  celda: number
  /** Velocidad en px/cuadro por celda (x hacia la derecha, y hacia abajo). */
  dx: Float32Array
  dy: Float32Array
  kmh: Float32Array
}

export function crearCampo(
  r: Rejilla, ancho: number, alto: number, celda: number,
  aLatLon: (x: number, y: number) => [number, number],
): Campo {
  const cols = Math.ceil(ancho / celda) + 1
  const filas = Math.ceil(alto / celda) + 1
  const dx = new Float32Array(cols * filas).fill(Number.NaN)
  const dy = new Float32Array(cols * filas).fill(Number.NaN)
  const kmh = new Float32Array(cols * filas)
  for (let f = 0; f < filas; f++) {
    for (let c = 0; c < cols; c++) {
      const [lat, lon] = aLatLon(c * celda, f * celda)
      const uv = interpolar(r, lat, lon)
      if (!uv) continue
      const k = f * cols + c
      dx[k] = uv[0] * FACTOR_VELOCIDAD
      dy[k] = -uv[1] * FACTOR_VELOCIDAD
      kmh[k] = Math.hypot(uv[0], uv[1])
    }
  }
  return { cols, filas, celda, dx, dy, kmh }
}

export interface NivelColor {
  desde: number
  color: string
}

export class MotorParticulas {
  private readonly ctx: CanvasRenderingContext2D
  private campo: Campo | null = null
  private ancho = 0
  private alto = 0
  private x = new Float32Array(0)
  private y = new Float32Array(0)
  private edad = new Float32Array(0)
  private nivel = new Uint8Array(0)
  private x0 = new Float32Array(0)
  private y0 = new Float32Array(0)
  private raf = 0
  private readonly canvas: HTMLCanvasElement
  private readonly niveles: NivelColor[]

  constructor(canvas: HTMLCanvasElement, niveles: NivelColor[]) {
    this.canvas = canvas
    this.niveles = niveles
    this.ctx = canvas.getContext('2d')!
  }

  configurar(ancho: number, alto: number, campo: Campo) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    this.ancho = ancho
    this.alto = alto
    this.campo = campo
    this.canvas.width = Math.round(ancho * dpr)
    this.canvas.height = Math.round(alto * dpr)
    this.canvas.style.width = `${ancho}px`
    this.canvas.style.height = `${alto}px`
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    this.ctx.lineCap = 'round'

    const n = Math.round(Math.min(MAX_PARTICULAS, Math.max(MIN_PARTICULAS, (ancho * alto) / PX2_POR_PARTICULA)))
    this.x = new Float32Array(n)
    this.y = new Float32Array(n)
    this.edad = new Float32Array(n)
    this.nivel = new Uint8Array(n)
    this.x0 = new Float32Array(n)
    this.y0 = new Float32Array(n)
    for (let i = 0; i < n; i++) {
      this.sembrar(i)
      this.edad[i] = Math.random() * EDAD_MAXIMA
    }
  }

  /** Arranca la animación; con `estatico` dibuja líneas de flujo fijas una sola vez. */
  iniciar(estatico: boolean) {
    this.detener()
    this.limpiar()
    if (!this.campo) return
    if (estatico) {
      this.dibujarEstatico()
      return
    }
    const cuadro = () => {
      this.paso()
      this.raf = requestAnimationFrame(cuadro)
    }
    this.raf = requestAnimationFrame(cuadro)
  }

  detener() {
    cancelAnimationFrame(this.raf)
    this.raf = 0
  }

  limpiar() {
    this.ctx.clearRect(0, 0, this.ancho, this.alto)
  }

  private velocidad(x: number, y: number): number {
    const c = this.campo!
    const col = Math.round(x / c.celda)
    const fila = Math.round(y / c.celda)
    if (col < 0 || fila < 0 || col >= c.cols || fila >= c.filas) return -1
    const k = fila * c.cols + col
    return Number.isNaN(c.dx[k]) ? -1 : k
  }

  private sembrar(i: number) {
    for (let intento = 0; intento < 6; intento++) {
      const x = Math.random() * this.ancho
      const y = Math.random() * this.alto
      if (this.velocidad(x, y) >= 0) {
        this.x[i] = x
        this.y[i] = y
        this.edad[i] = 0
        return
      }
    }
    this.x[i] = -1
    this.y[i] = -1
    this.edad[i] = EDAD_MAXIMA
  }

  private nivelDe(kmh: number): number {
    let n = 0
    for (let i = 0; i < this.niveles.length; i++) if (kmh >= this.niveles[i].desde) n = i
    return n
  }

  private paso() {
    const ctx = this.ctx
    const c = this.campo!
    const total = this.x.length

    ctx.globalCompositeOperation = 'destination-in'
    ctx.fillStyle = `rgba(0, 0, 0, ${DESVANECER})`
    ctx.fillRect(0, 0, this.ancho, this.alto)
    ctx.globalCompositeOperation = 'source-over'

    for (let i = 0; i < total; i++) {
      this.edad[i]++
      const k = this.edad[i] > EDAD_MAXIMA ? -1 : this.velocidad(this.x[i], this.y[i])
      if (k < 0) {
        this.sembrar(i)
        this.x0[i] = Number.NaN
        continue
      }
      this.x0[i] = this.x[i]
      this.y0[i] = this.y[i]
      this.x[i] += c.dx[k]
      this.y[i] += c.dy[k]
      this.nivel[i] = this.nivelDe(c.kmh[k])
    }

    ctx.lineWidth = 1.6
    ctx.globalAlpha = 0.9
    for (let n = 0; n < this.niveles.length; n++) {
      ctx.beginPath()
      for (let i = 0; i < total; i++) {
        if (this.nivel[i] !== n || Number.isNaN(this.x0[i])) continue
        ctx.moveTo(this.x0[i], this.y0[i])
        ctx.lineTo(this.x[i], this.y[i])
      }
      ctx.strokeStyle = this.niveles[n].color
      ctx.stroke()
    }
    ctx.globalAlpha = 1
  }

  private dibujarEstatico() {
    const ctx = this.ctx
    const c = this.campo!
    const pasos = 14
    ctx.lineWidth = 1.4
    ctx.globalAlpha = 0.75
    // Menos líneas que partículas animadas para que se lea como un mapa de flujo.
    const total = Math.round(this.x.length / 2)
    for (let i = 0; i < total; i++) {
      let x = this.x[i]
      let y = this.y[i]
      let k = this.velocidad(x, y)
      if (k < 0) continue
      ctx.beginPath()
      ctx.strokeStyle = this.niveles[this.nivelDe(c.kmh[k])].color
      ctx.moveTo(x, y)
      for (let s = 0; s < pasos && k >= 0; s++) {
        x += c.dx[k] * 3
        y += c.dy[k] * 3
        ctx.lineTo(x, y)
        k = this.velocidad(x, y)
      }
      ctx.stroke()
    }
    ctx.globalAlpha = 1
  }
}
