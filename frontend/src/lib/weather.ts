import type { CategoriaCielo, Pronostico } from '../types'

/** Obtiene la hora local (0..23) del lugar usando su zona horaria IANA o la marca ISO recibida. */
export function horaEnZona(
  zonaHoraria?: string | null,
  actualizado?: string | null,
  ahora: Date = new Date(),
): number {
  if (zonaHoraria) {
    try {
      const partes = new Intl.DateTimeFormat('en-US', {
        timeZone: zonaHoraria,
        hour: 'numeric',
        hourCycle: 'h23',
      }).formatToParts(ahora)
      const valor = Number(partes.find((p) => p.type === 'hour')?.value)
      if (!Number.isNaN(valor)) return valor % 24
    } catch {
      // Zona IANA inválida: se usa respaldo abajo.
    }
  }

  if (actualizado && actualizado.length >= 13) {
    const horaIso = Number(actualizado.slice(11, 13))
    if (Number.isInteger(horaIso) && horaIso >= 0 && horaIso <= 23) return horaIso
  }

  return ahora.getHours()
}

/** Entre 18:00 y 05:59 se considera cielo nocturno. */
export const esHoraNocturna = (hora: number) => hora >= 18 || hora < 6

export function esDeNochePorPronostico(
  pronostico?: Pick<Pronostico, 'zonaHoraria' | 'actual'> | null,
  ahora: Date = new Date(),
): boolean {
  if (!pronostico) return esHoraNocturna(ahora.getHours())
  return esHoraNocturna(horaEnZona(pronostico.zonaHoraria, pronostico.actual.actualizado, ahora))
}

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
