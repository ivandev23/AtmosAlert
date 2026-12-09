export type ActividadId = 'correr' | 'moto' | 'picnic' | 'viaje'

export interface Ubicacion {
  id: string
  nombre: string
  lat: number
  lon: number
}

export interface ClimaActual {
  actualizado: string
  temperatura: number
  sensacionTermica: number
  humedad: number
  vientoKmh: number
  codigoClima: number
}

export interface DiaPronostico {
  fecha: string
  codigoClima: number
  maxima: number
  minima: number
  probabilidadLluvia: number
  vientoMaxKmh: number
  uv: number
}

export interface Pronostico {
  zonaHoraria: string
  actual: ClimaActual
  dias: DiaPronostico[]
}

export type EstadoAlertas = 'ok' | 'sin_cobertura' | 'no_disponible'

export interface Alerta {
  evento: string
  severidad: string
  titular: string
  zona: string
  inicio: string | null
  expira: string
  fuente: string
}

export interface RespuestaAlertas {
  estado: EstadoAlertas
  alertas: Alerta[]
}

export type Recomendacion = 'conviene' | 'con_precaucion' | 'no_conviene'

export interface DiaEvaluado {
  fecha: string
  puntaje: number
  recomendacion: Recomendacion
  etiqueta: string
  hayAlerta: boolean
  motivo: string
  detalle: { lluvia: number; temperatura: number; viento: number; uv: number }
}

export interface RespuestaMejorDia {
  actividad: ActividadId
  estadoAlertas: EstadoAlertas
  mejorFecha: string | null
  dias: DiaEvaluado[]
}

export type CategoriaCielo = 'despejado' | 'parcial' | 'nublado' | 'lluvia' | 'nieve' | 'tormenta'

export interface VientoPunto {
  lat: number
  lon: number
  velocidadKmh: number
  direccionGrados: number
  rafagaKmh: number | null
  hora: string
}

export interface RespuestaViento {
  fuente: string
  pasoGrados: number
  puntos: VientoPunto[]
}
