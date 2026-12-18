import type { Alerta, TemaNoticia } from '../types'

const STORAGE_KEY = 'atmos.alertasLeidas.v1'
const MAX_GUARDADAS = 200

export interface TemaOpcion {
  id: TemaNoticia
  etiqueta: string
}

export const TEMAS_NOTICIAS: TemaOpcion[] = [
  { id: 'tormentas', etiqueta: 'Tormentas' },
  { id: 'ciclones', etiqueta: 'Ciclones' },
  { id: 'inundaciones', etiqueta: 'Inundaciones' },
  { id: 'invierno', etiqueta: 'Clima invernal' },
  { id: 'calor', etiqueta: 'Calor y sequía' },
  { id: 'el_nino', etiqueta: 'El Niño' },
  { id: 'viento', etiqueta: 'Viento' },
  { id: 'incendios', etiqueta: 'Incendios' },
  { id: 'general', etiqueta: 'Clima general' },
]

export function etiquetaTema(tema?: string | null): string {
  if (!tema) return 'Todos'
  return TEMAS_NOTICIAS.find((t) => t.id === tema)?.etiqueta ?? tema
}

export function claveDeAlerta(a: Alerta): string {
  return a.id?.trim() || `${a.evento}|${a.zona}|${a.expira}`
}

export function cargarAlertasLeidas(): Set<string> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return new Set()
    const arr = JSON.parse(raw)
    if (!Array.isArray(arr)) return new Set()
    return new Set(arr.filter((x): x is string => typeof x === 'string'))
  } catch {
    return new Set()
  }
}

export function marcarAlertaLeida(clave: string): Set<string> {
  const actual = cargarAlertasLeidas()
  if (clave) {
    actual.delete(clave)
    actual.add(clave)
  }
  const acotado = Array.from(actual).slice(-MAX_GUARDADAS)
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(acotado))
  } catch {
    /* almacenamiento lleno o bloqueado: se mantiene en memoria para la sesión actual */
  }
  return new Set(acotado)
}

export function contarNoLeidas(alertas: Alerta[], leidas: Set<string>): number {
  let n = 0
  for (const a of alertas) {
    if (!leidas.has(claveDeAlerta(a))) n++
  }
  return n
}

function prioridadSeveridad(severidad: string): number {
  const s = severidad.trim().toLowerCase()
  if (s.includes('extrem')) return 0
  if (s.includes('sever')) return 1
  if (s.includes('moder')) return 2
  if (s.includes('menor')) return 3
  return 4
}

export function ordenarAlertasPorSeveridad(alertas: Alerta[]): Alerta[] {
  return [...alertas].sort((a, b) => {
    const diffSev = prioridadSeveridad(a.severidad) - prioridadSeveridad(b.severidad)
    if (diffSev !== 0) return diffSev
    const fa = Date.parse(a.inicio || a.expira || '') || 0
    const fb = Date.parse(b.inicio || b.expira || '') || 0
    return fb - fa
  })
}

export function temaDeAlerta(a: Alerta): TemaNoticia {
  const texto = `${a.eventoOriginal ?? ''} ${a.evento}`.toLowerCase()
  if (texto.includes('tornado') || texto.includes('thunderstorm') || (texto.includes('tormenta') && !texto.includes('invernal'))) {
    return 'tormentas'
  }
  switch (a.categoria) {
    case 'ciclon':
      return 'ciclones'
    case 'tornado':
    case 'tormenta':
      return 'tormentas'
    case 'invierno':
      return 'invierno'
    case 'inundacion':
    case 'costa':
      return 'inundaciones'
    case 'calor':
      return 'calor'
    case 'viento':
      return 'viento'
    case 'incendio':
      return 'incendios'
    default:
      return 'tormentas'
  }
}
