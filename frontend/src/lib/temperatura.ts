import type { Unidad } from '../types'

/** Convierte una temperatura guardada en °C a la unidad preferida para mostrarla. */
export const aUnidad = (celsius: number, u: Unidad): number =>
  u === 'F' ? (celsius * 9) / 5 + 32 : celsius

/** Convierte una temperatura ingresada en `u` de vuelta a °C para enviarla al backend. */
export const aCelsius = (valor: number, u: Unidad): number =>
  u === 'F' ? ((valor - 32) * 5) / 9 : valor

export const simboloUnidad = (u: Unidad): string => (u === 'F' ? '°F' : '°C')
