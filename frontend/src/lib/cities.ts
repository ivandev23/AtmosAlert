import type { ActividadId, Ubicacion } from '../types'

export const CIUDADES: Ubicacion[] = [
  { id: 'wichita', nombre: 'Wichita', lat: 37.6872, lon: -97.3301 },
  { id: 'oklahoma-city', nombre: 'Oklahoma City', lat: 35.4676, lon: -97.5164 },
  { id: 'dallas', nombre: 'Dallas', lat: 32.7767, lon: -96.797 },
  { id: 'denver', nombre: 'Denver', lat: 39.7392, lon: -104.9903 },
  { id: 'barranquilla', nombre: 'Barranquilla', lat: 10.9685, lon: -74.7813 },
  { id: 'medellin', nombre: 'Medellín', lat: 6.2476, lon: -75.5658 },
]

export const ACTIVIDADES: { id: ActividadId; label: string }[] = [
  { id: 'correr', label: 'Correr' },
  { id: 'moto', label: 'Moto' },
  { id: 'picnic', label: 'Picnic' },
  { id: 'viaje', label: 'Viaje' },
]
