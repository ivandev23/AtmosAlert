import type { CategoriaCielo } from '../types'

export function categoriaCielo(codigo: number): CategoriaCielo {
  if (codigo === 0 || codigo === 1) return 'despejado'
  if (codigo === 2) return 'parcial'
  if (codigo === 3 || codigo === 45 || codigo === 48) return 'nublado'
  if (codigo >= 95) return 'tormenta'
  if ((codigo >= 71 && codigo <= 77) || codigo === 85 || codigo === 86) return 'nieve'
  if (codigo >= 51) return 'lluvia'
  return 'nublado'
}

const etiquetas: Record<number, string> = {
  0: 'Despejado',
  1: 'Mayormente despejado',
  2: 'Parcialmente nublado',
  3: 'Nublado',
  45: 'Niebla',
  48: 'Niebla con escarcha',
  51: 'Llovizna ligera',
  53: 'Llovizna',
  55: 'Llovizna intensa',
  56: 'Llovizna helada',
  57: 'Llovizna helada intensa',
  61: 'Lluvia ligera',
  63: 'Lluvia',
  65: 'Lluvia fuerte',
  66: 'Lluvia helada',
  67: 'Lluvia helada fuerte',
  71: 'Nieve ligera',
  73: 'Nieve',
  75: 'Nieve fuerte',
  77: 'Granos de nieve',
  80: 'Chubascos ligeros',
  81: 'Chubascos',
  82: 'Chubascos fuertes',
  85: 'Chubascos de nieve',
  86: 'Chubascos de nieve fuertes',
  95: 'Tormenta eléctrica',
  96: 'Tormenta con granizo',
  99: 'Tormenta con granizo fuerte',
}

export const etiquetaClima = (codigo: number) => etiquetas[codigo] ?? 'Condición desconocida'

export function nivelUv(uv: number): string {
  if (uv >= 11) return 'Extremo'
  if (uv >= 8) return 'Muy alto'
  if (uv >= 6) return 'Alto'
  if (uv >= 3) return 'Moderado'
  return 'Bajo'
}
