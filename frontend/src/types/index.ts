export type Unidad = 'C' | 'F'

export interface Usuario {
  id: string
  email: string
  creadoEn: string
  nombre?: string | null
  unidadTemperatura?: Unidad
  fotoVersion?: string | null
}

export type ActividadId = 'correr' | 'moto' | 'picnic' | 'viaje' | 'ciclismo' | 'playa' | 'senderismo'

export interface LimiteActividad {
  actividad: ActividadId
  lluviaMaximaPct: number
  vientoMaximoKmh: number
  temperaturaMinimaC: number
  temperaturaMaximaC: number
  uvMaximo: number
}

export interface Favorito {
  id: string
  nombre: string
  latitud: number
  longitud: number
  actividades: LimiteActividad[]
}

export interface ListaFavoritos {
  maximo: number
  favoritos: Favorito[]
}

export interface Ubicacion {
  id: string
  nombre: string
  region?: string
  pais?: string
  codigoPais?: string
  zonaHoraria?: string
  lat: number
  lon: number
}

export interface LugarBusqueda {
  nombre: string
  region: string
  pais: string
  codigoPais: string
  latitud: number
  longitud: number
  zonaHoraria: string
}

export interface RespuestaBusquedaLugares {
  fuente: string
  lugares: LugarBusqueda[]
}

export interface RespuestaLugarReverso {
  encontrado: boolean
  fuente: string
  nombre?: string
  region?: string
  pais?: string
  codigoPais?: string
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

export interface FuenteObservacion {
  estado: 'real' | 'modelo' | 'no_disponible'
  estacionId?: string | null
  estacionNombre?: string | null
  distanciaKm?: number | null
}

export interface Pronostico {
  zonaHoraria: string
  fuenteActual?: FuenteObservacion | null
  actual: ClimaActual
  dias: DiaPronostico[]
}

export interface HoraLluvia {
  hora: string
  probabilidadLluvia: number
  precipitacionMm: number
}

export interface DiaLluvia {
  fecha: string
  probabilidadMaxLluvia: number
  precipitacionMm: number
}

export interface RespuestaLluvia {
  fuente: string
  zonaHoraria: string
  actualizado: string
  ahora: {
    probabilidadLluvia: number
    precipitacionMm: number
  }
  horas: HoraLluvia[]
  dias: DiaLluvia[]
}

export type EstadoAlertas = 'ok' | 'sin_cobertura' | 'no_disponible'

export type CategoriaAlerta =
  | 'inundacion'
  | 'tornado'
  | 'tormenta'
  | 'ciclon'
  | 'invierno'
  | 'viento'
  | 'calor'
  | 'niebla'
  | 'incendio'
  | 'costa'
  | 'aire'
  | 'general'

export type TipoAlerta = 'vigilancia' | 'aviso' | 'aviso_informativo' | 'general'

export interface Alerta {
  id?: string
  evento: string
  eventoOriginal?: string | null
  tipo?: TipoAlerta | string
  severidad: string
  urgencia?: string
  certeza?: string
  titular: string
  titularOriginal?: string | null
  zona: string
  inicio: string | null
  expira: string
  zonaHorariaNws?: string | null
  fuente: string
  categoria?: CategoriaAlerta | string
  descripcion?: string | null
  descripcionOriginal?: string | null
  recomendacion?: string | null
  instruccionOriginal?: string | null
  traduccionAutomatica?: boolean
  traduccionFallida?: boolean
  latitud?: number | null
  longitud?: number | null
}

export interface RespuestaAlertas {
  estado: EstadoAlertas
  alertas: Alerta[]
}

export type TemaNoticia =
  | 'el_nino'
  | 'tormentas'
  | 'ciclones'
  | 'calor'
  | 'inundaciones'
  | 'invierno'
  | 'viento'
  | 'incendios'
  | 'general'

export type EstadoNoticias = 'ok' | 'cache_respaldo' | 'no_disponible'

export interface NoticiaClima {
  id: string
  titulo: string
  descripcion: string
  enlace: string
  fuente: string
  fuenteId: string
  publicadaEn: string
  tema: TemaNoticia | string
  imagenUrl?: string | null
}

export interface RespuestaNoticias {
  estado: EstadoNoticias
  noticias: NoticiaClima[]
  total: number
  pagina: number
  limite: number
  fuentesDisponibles: string[]
  temasDisponibles: string[]
}

export type Recomendacion = 'conviene' | 'con_precaucion' | 'no_conviene'

export interface DiaEvaluado {
  fecha: string
  puntaje: number
  recomendacion: Recomendacion
  etiqueta: string
  hayAlerta: boolean
  alertaEvento?: string | null
  alertaCategoria?: string | null
  alertaSeveridad?: string | null
  alertaDescripcion?: string | null
  alertaRecomendacion?: string | null
  alertaZona?: string | null
  alertaExpira?: string | null
  alertaTipo?: string | null
  alertaUrgencia?: string | null
  alertaCerteza?: string | null
  alertaEventoOriginal?: string | null
  alertaTitularOriginal?: string | null
  alertaDescripcionOriginal?: string | null
  alertaInstruccionOriginal?: string | null
  alertaTraduccionAutomatica?: boolean
  alertaTraduccionFallida?: boolean
  alertaZonaHorariaNws?: string | null
  alertaInicio?: string | null
  motivo: string
  codigoClima: number
  probabilidadLluvia: number
  limiteLluvia: number
  temperaturaMin: number
  temperaturaMax: number
  limiteTemperaturaMin: number
  limiteTemperaturaMax: number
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

export interface RespuestaLugarMapa {
  encontrado: boolean
  fuente: string
  nombre?: string
  region?: string
  pais?: string
  codigoPais?: string
}

export type CategoriaCiclon = 'depresion' | 'tormenta' | 'cat1' | 'cat2' | 'cat3' | 'cat4' | 'cat5'

export interface PuntoCiclon {
  lat: number
  lon: number
  fecha: string
  vientoKmh: number
  rafagaKmh: number | null
  presionHpa: number | null
  categoria: CategoriaCiclon
}

export interface Ciclon {
  id: string
  nombre: string
  agencia: string
  alerta: 'verde' | 'naranja' | 'roja'
  categoria: CategoriaCiclon
  esHuracan: boolean
  actual: PuntoCiclon
  trayectoria: PuntoCiclon[]
  pronostico: PuntoCiclon[]
  /** Polígono [lat, lon] del cono de incertidumbre; vacío si no hay. */
  cono: [number, number][]
  reporte: string | null
}

export interface RespuestaCiclones {
  fuente: string
  consultado: string
  ciclones: Ciclon[]
}
