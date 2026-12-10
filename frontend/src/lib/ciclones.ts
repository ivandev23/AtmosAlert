import type { CategoriaCiclon, Ciclon } from '../types'

export const CICLONES_FUENTE = 'GDACS (ONU / Comisión Europea)'
export const CICLONES_ATRIBUCION = 'Ciclones: <a href="https://www.gdacs.org/" target="_blank" rel="noopener">GDACS</a>'

/** Colores por categoría (Saffir-Simpson), ajustados para leerse sobre el mapa claro. */
export const COLOR_CATEGORIA: Record<CategoriaCiclon, string> = {
  depresion: '#4f8fb8',
  tormenta: '#1f9d8b',
  cat1: '#e0a800',
  cat2: '#f08c00',
  cat3: '#e05500',
  cat4: '#c4122f',
  cat5: '#8e1a7a',
}

export const ORDEN_CATEGORIAS: CategoriaCiclon[] = ['depresion', 'tormenta', 'cat1', 'cat2', 'cat3', 'cat4', 'cat5']

export const CORTO_CATEGORIA: Record<CategoriaCiclon, string> = {
  depresion: 'DT',
  tormenta: 'TT',
  cat1: '1',
  cat2: '2',
  cat3: '3',
  cat4: '4',
  cat5: '5',
}

/**
 * Nombre según la cuenca: "huracán" en el Atlántico y el Pacífico nororiental (América),
 * "tifón" en el Pacífico noroccidental y "ciclón" en el resto (Índico, hemisferio sur).
 */
export function nombreCategoria(c: CategoriaCiclon, lat: number, lon: number): string {
  if (c === 'depresion') return 'Depresión tropical'
  if (c === 'tormenta') return 'Tormenta tropical'
  const lonN = ((((lon + 180) % 360) + 360) % 360) - 180
  const tipo = lat >= 0 && lonN < -20 ? 'Huracán' : lat >= 0 && lonN > 100 ? 'Tifón' : 'Ciclón'
  return `${tipo} categoría ${c.slice(3)}`
}

export const ALERTA_TEXTO: Record<Ciclon['alerta'], string> = {
  verde: 'Impacto bajo',
  naranja: 'Impacto moderado',
  roja: 'Impacto alto',
}
