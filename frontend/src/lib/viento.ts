export const VIENTO_FUENTE = 'Open-Meteo'
export const VIENTO_ATRIBUCION = 'Viento: <a href="https://open-meteo.com/" target="_blank" rel="noopener">Open-Meteo.com</a> (CC BY 4.0)'

export interface NivelViento {
  desde: number
  etiqueta: string
  color: string
}

export const LEYENDA_VIENTO: NivelViento[] = [
  { desde: 0, etiqueta: '0–10', color: '#4f8fb8' },
  { desde: 10, etiqueta: '10–20', color: '#1f9d8b' },
  { desde: 20, etiqueta: '20–40', color: '#c79a00' },
  { desde: 40, etiqueta: '40–60', color: '#e06a00' },
  { desde: 60, etiqueta: '60+', color: '#b3122e' },
]

export function nivelViento(kmh: number): NivelViento {
  return [...LEYENDA_VIENTO].reverse().find((n) => kmh >= n.desde) ?? LEYENDA_VIENTO[0]
}

const PUNTOS = ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO']

/** 315 -> "NO". La dirección meteorológica indica de dónde viene el viento. */
export function puntoCardinal(grados: number): string {
  return PUNTOS[Math.round((((grados % 360) + 360) % 360) / 45) % 8]
}

/** Descripción corta del viento máximo del día (km/h), en escala aproximada de Beaufort. */
export function etiquetaViento(kmh: number): string {
  if (kmh >= 50) return 'Muy fuerte'
  if (kmh >= 29) return 'Fuerte'
  if (kmh >= 12) return 'Moderado'
  if (kmh >= 6) return 'Suave'
  return 'Calma'
}
