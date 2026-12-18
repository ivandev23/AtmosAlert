import type { ActividadId, Ubicacion } from '../types'

export const CIUDADES: Ubicacion[] = [
  { id: 'wichita', nombre: 'Wichita', region: 'Kansas', pais: 'Estados Unidos', codigoPais: 'US', lat: 37.6872, lon: -97.3301 },
  { id: 'oklahoma-city', nombre: 'Oklahoma City', region: 'Oklahoma', pais: 'Estados Unidos', codigoPais: 'US', lat: 35.4676, lon: -97.5164 },
  { id: 'dallas', nombre: 'Dallas', region: 'Texas', pais: 'Estados Unidos', codigoPais: 'US', lat: 32.7767, lon: -96.797 },
  { id: 'denver', nombre: 'Denver', region: 'Colorado', pais: 'Estados Unidos', codigoPais: 'US', lat: 39.7392, lon: -104.9903 },
  { id: 'barranquilla', nombre: 'Barranquilla', region: 'Atlántico', pais: 'Colombia', codigoPais: 'CO', lat: 10.9685, lon: -74.7813 },
  { id: 'bogota', nombre: 'Bogotá', region: 'Bogotá D.C.', pais: 'Colombia', codigoPais: 'CO', lat: 4.6097, lon: -74.0817 },
  { id: 'medellin', nombre: 'Medellín', region: 'Antioquia', pais: 'Colombia', codigoPais: 'CO', lat: 6.2476, lon: -75.5658 },
  { id: 'cali', nombre: 'Cali', region: 'Valle del Cauca', pais: 'Colombia', codigoPais: 'CO', lat: 3.4372, lon: -76.5225 },
  { id: 'ciudad-de-mexico', nombre: 'Ciudad de México', region: 'Ciudad de México', pais: 'México', codigoPais: 'MX', lat: 19.4326, lon: -99.1332 },
  { id: 'buenos-aires', nombre: 'Buenos Aires', region: 'Buenos Aires', pais: 'Argentina', codigoPais: 'AR', lat: -34.6037, lon: -58.3816 },
  { id: 'lima', nombre: 'Lima', region: 'Lima', pais: 'Perú', codigoPais: 'PE', lat: -12.0464, lon: -77.0428 },
  { id: 'santiago', nombre: 'Santiago', region: 'Región Metropolitana', pais: 'Chile', codigoPais: 'CL', lat: -33.4489, lon: -70.6693 },
  { id: 'toronto', nombre: 'Toronto', region: 'Ontario', pais: 'Canadá', codigoPais: 'CA', lat: 43.6532, lon: -79.3832 },
  { id: 'vancouver', nombre: 'Vancouver', region: 'Columbia Británica', pais: 'Canadá', codigoPais: 'CA', lat: 49.2827, lon: -123.1207 },
]

export type FiltroRegionId = 'mundo' | 'colombia' | 'latinoamerica' | 'canada' | 'eeuu'

export const CODIGOS_LATINOAMERICA = [
  'AR', 'BO', 'BR', 'CL', 'CO', 'CR', 'CU', 'DO', 'EC', 'SV',
  'GT', 'HN', 'MX', 'NI', 'PA', 'PY', 'PE', 'UY', 'VE',
] as const

export interface FiltroRegion {
  id: FiltroRegionId
  etiqueta: string
  paisParam?: string
  codigos?: readonly string[]
}

export const FILTROS_REGION: FiltroRegion[] = [
  { id: 'mundo', etiqueta: 'Todo el mundo' },
  { id: 'colombia', etiqueta: 'Colombia', paisParam: 'CO', codigos: ['CO'] },
  {
    id: 'latinoamerica',
    etiqueta: 'Latinoamérica',
    paisParam: CODIGOS_LATINOAMERICA.join(','),
    codigos: CODIGOS_LATINOAMERICA,
  },
  { id: 'canada', etiqueta: 'Canadá', paisParam: 'CA', codigos: ['CA'] },
  { id: 'eeuu', etiqueta: 'EE. UU.', paisParam: 'US', codigos: ['US'] },
]

export const ACTIVIDADES: { id: ActividadId; label: string }[] = [
  { id: 'correr', label: 'Correr' },
  { id: 'moto', label: 'Moto' },
  { id: 'picnic', label: 'Picnic' },
  { id: 'viaje', label: 'Viaje' },
  { id: 'ciclismo', label: 'Ciclismo' },
  { id: 'playa', label: 'Playa' },
  { id: 'senderismo', label: 'Senderismo' },
]

const CLAVE_UBICACION_PENDIENTE = 'atmos.ubicacionPendiente'

/** Guarda temporalmente una ubicación elegida en otra página (p. ej. /noticias) para abrirla al entrar en Inicio o /app. */
export function guardarUbicacionPendiente(u: Ubicacion): void {
  try {
    sessionStorage.setItem(CLAVE_UBICACION_PENDIENTE, JSON.stringify(u))
  } catch {
    /* sessionStorage puede estar bloqueado en modo privado estricto. */
  }
}

/** Lee la ubicación pendiente sin eliminarla aún (permite inicializar varios estados en el mismo montaje). */
export function leerUbicacionPendiente(): Ubicacion | null {
  try {
    const crudo = sessionStorage.getItem(CLAVE_UBICACION_PENDIENTE)
    if (!crudo) return null
    const dato = JSON.parse(crudo) as Partial<Ubicacion>
    if (
      typeof dato?.nombre !== 'string' ||
      typeof dato.lat !== 'number' ||
      typeof dato.lon !== 'number'
    ) {
      return null
    }
    return {
      id: typeof dato.id === 'string' ? dato.id : `${dato.lat},${dato.lon}`,
      nombre: dato.nombre,
      region: typeof dato.region === 'string' ? dato.region : undefined,
      pais: typeof dato.pais === 'string' ? dato.pais : 'Estados Unidos',
      codigoPais: typeof dato.codigoPais === 'string' ? dato.codigoPais : undefined,
      lat: dato.lat,
      lon: dato.lon,
      zonaHoraria: typeof dato.zonaHoraria === 'string' ? dato.zonaHoraria : undefined,
    }
  } catch {
    return null
  }
}

/** Limpia la ubicación pendiente ya aplicada tras el montaje. */
export function limpiarUbicacionPendiente(): void {
  try {
    sessionStorage.removeItem(CLAVE_UBICACION_PENDIENTE)
  } catch {
    /* sin acceso a sessionStorage */
  }
}

/** Lee y limpia en un paso la ubicación pendiente de navegación. */
export function consumirUbicacionPendiente(): Ubicacion | null {
  const ubicacion = leerUbicacionPendiente()
  limpiarUbicacionPendiente()
  return ubicacion
}
