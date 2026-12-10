import type { HoraLluvia } from '../types'
import { diaCortoDe, horaLocal } from './format'

export type NivelIntensidadLluvia = 'sin_lluvia' | 'ligera' | 'moderada' | 'fuerte'

/**
 * Umbrales de intensidad de lluvia por hora (mm/h, equivalente a mm acumulados en 1 h).
 * Centralizados en esta constante para que el equipo pueda revisarlos o ajustarlos fácilmente:
 * - < 0.1 mm/h: Sin lluvia
 * - 0.1 a < 2.5 mm/h: Ligera
 * - 2.5 a < 7.6 mm/h: Moderada
 * - >= 7.6 mm/h: Fuerte
 */
export const UMBRALES_LLUVIA = {
  ligeraDesdeMm: 0.1,
  moderadaDesdeMm: 2.5,
  fuerteDesdeMm: 7.6,
} as const

export interface InfoIntensidadLluvia {
  nivel: NivelIntensidadLluvia
  etiqueta: string
  colorBarra: string
}

export function clasificarIntensidadLluvia(mmPorHora: number): InfoIntensidadLluvia {
  if (mmPorHora >= UMBRALES_LLUVIA.fuerteDesdeMm) {
    return { nivel: 'fuerte', etiqueta: 'Fuerte', colorBarra: '#a31d1d' }
  }
  if (mmPorHora >= UMBRALES_LLUVIA.moderadaDesdeMm) {
    return { nivel: 'moderada', etiqueta: 'Moderada', colorBarra: '#c77700' }
  }
  if (mmPorHora >= UMBRALES_LLUVIA.ligeraDesdeMm) {
    return { nivel: 'ligera', etiqueta: 'Ligera', colorBarra: '#0b6e85' }
  }
  return { nivel: 'sin_lluvia', etiqueta: 'Sin lluvia', colorBarra: '#9eb1c4' }
}

export function proximaHoraConLluvia(horas: HoraLluvia[]): { indice: number; hora: HoraLluvia } | null {
  for (let i = 0; i < horas.length; i++) {
    if (horas[i].precipitacionMm >= UMBRALES_LLUVIA.ligeraDesdeMm) {
      return { indice: i, hora: horas[i] }
    }
  }
  return null
}

export function formatearHoraLluviaLocal(horaIso: string, fechaActual: string): string {
  const fecha = horaIso.slice(0, 10)
  const hhmm = horaLocal(horaIso)
  return fecha === fechaActual ? `Hoy · ${hhmm}` : `${diaCortoDe(fecha)} · ${hhmm}`
}

export function formatearMm(mm: number): string {
  return mm >= 10 ? mm.toFixed(0) : mm.toFixed(1)
}
