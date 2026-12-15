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

export type NivelLluviaDia = 'seco' | 'ligera' | 'moderada' | 'fuerte'

/**
 * Umbrales de lluvia acumulada en el día (mm), separados de los horarios porque un día suma 24 h.
 * "Seco" termina en el mismo valor que la intensidad "Ligera" por hora, para que la nubecita
 * nunca contradiga el texto "Seco / Con lluvia" de la fila.
 * - < 0.1 mm: Seco
 * - 0.1 a < 1 mm: Ligera
 * - 1 a 5 mm: Moderada
 * - > 5 mm: Fuerte
 */
export const UMBRALES_LLUVIA_DIA = {
  ligeraDesdeMm: UMBRALES_LLUVIA.ligeraDesdeMm,
  moderadaDesdeMm: 1,
  fuerteMasDeMm: 5,
} as const

/**
 * El pronóstico diario no trae nubosidad: una probabilidad máxima de lluvia baja es la mejor
 * señal disponible de cielo poco cubierto, así que por debajo de este % el día seco lleva sol.
 */
export const PROBABILIDAD_MAX_CON_SOL = 20

export interface InfoLluviaDia {
  nivel: NivelLluviaDia
  conSol: boolean
  etiqueta: string
}

const ETIQUETAS_DIA: Record<NivelLluviaDia, string> = {
  seco: 'Día seco',
  ligera: 'Lluvia ligera',
  moderada: 'Lluvia moderada',
  fuerte: 'Lluvia fuerte',
}

export function clasificarDiaLluvia(mm: number, probabilidadMax: number): InfoLluviaDia {
  const nivel: NivelLluviaDia =
    mm > UMBRALES_LLUVIA_DIA.fuerteMasDeMm ? 'fuerte'
      : mm >= UMBRALES_LLUVIA_DIA.moderadaDesdeMm ? 'moderada'
        : mm >= UMBRALES_LLUVIA_DIA.ligeraDesdeMm ? 'ligera'
          : 'seco'
  return {
    nivel,
    conSol: nivel === 'seco' && probabilidadMax < PROBABILIDAD_MAX_CON_SOL,
    etiqueta: ETIQUETAS_DIA[nivel],
  }
}

export type CieloDia = 'despejado' | 'cubierto' | Exclude<NivelLluviaDia, 'seco'>

/** Color de cielo que acompaña a la nube: el día seco se distingue por si lleva sol o no. */
export function cieloDia(nivel: NivelLluviaDia, conSol: boolean): CieloDia {
  return nivel === 'seco' ? (conSol ? 'despejado' : 'cubierto') : nivel
}

/** Explica qué rango de mm corresponde a cada nivel, para entender por qué sale esa nube. Sale de los umbrales. */
export function rangoNivelDia(nivel: NivelLluviaDia): string {
  const { ligeraDesdeMm, moderadaDesdeMm, fuerteMasDeMm } = UMBRALES_LLUVIA_DIA
  switch (nivel) {
    case 'seco': return `Menos de ${ligeraDesdeMm} mm en el día`
    case 'ligera': return `De ${ligeraDesdeMm} a ${moderadaDesdeMm} mm en el día`
    case 'moderada': return `De ${moderadaDesdeMm} a ${fuerteMasDeMm} mm en el día`
    case 'fuerte': return `Más de ${fuerteMasDeMm} mm en el día`
  }
}

/** Horas del pronóstico (48 h) que caen en la fecha dada; vacío para los días más lejanos. */
export function horasDelDia(horas: HoraLluvia[], fecha: string): HoraLluvia[] {
  return horas.filter((h) => h.hora.slice(0, 10) === fecha)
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
