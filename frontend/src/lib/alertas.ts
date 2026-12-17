import type { Alerta, CategoriaAlerta, TipoAlerta } from '../types'

interface GuiaLocal {
  etiqueta: string
  descripcion: string
  recomendacion: string
}

const GUIAS: Record<CategoriaAlerta, GuiaLocal> = {
  inundacion: {
    etiqueta: 'inundación',
    descripcion: 'Acumulación o desbordamiento de agua capaz de cubrir vías, puentes bajos y sótanos.',
    recomendacion: 'No cruces calles ni corrientes de agua a pie o en auto; evita pasos subterráneos y estaciona en zonas altas.',
  },
  tornado: {
    etiqueta: 'tornado',
    descripcion: 'Tormenta severa con posibilidad de viento rotatorio intenso y objetos lanzados por el aire.',
    recomendacion: 'Refúgiate en una habitación interior sin ventanas en la planta más baja y evita vehículos o espacios abiertos.',
  },
  tormenta: {
    etiqueta: 'tormenta eléctrica',
    descripcion: 'Descargas eléctricas frecuentes, ráfagas fuertes y lluvia intensa o granizo.',
    recomendacion: 'Suspende actividades al aire libre, aléjate de árboles y agua, y espera bajo techo seguro hasta 30 minutos tras el último trueno.',
  },
  ciclon: {
    etiqueta: 'ciclón o huracán',
    descripcion: 'Sistema ciclónico intenso visto desde satélite con vientos destructivos, lluvia fuerte y marejada.',
    recomendacion: 'Asegura puertas, ventanas y objetos sueltos, prepara suministros básicos y sigue avisos de evacuación o refugios oficiales.',
  },
  invierno: {
    etiqueta: 'clima invernal',
    descripcion: 'Temperaturas bajo cero, nieve, ventisca o hielo que vuelven peligrosas las vías y aumentan el riesgo térmico.',
    recomendacion: 'Abrígate en capas térmicas con gorro y guantes, evita viajes innecesarios y conduce con distancia extra de frenado.',
  },
  viento: {
    etiqueta: 'viento fuerte',
    descripcion: 'Ráfagas intensas que pueden desestabilizar bicicletas, motos y desprender ramas u objetos.',
    recomendacion: 'Evita salir en moto o bicicleta en zonas abiertas, asegura objetos en balcones y no te detengas bajo árboles o cables.',
  },
  calor: {
    etiqueta: 'calor extremo',
    descripcion: 'Temperatura y radiación elevadas con riesgo de deshidratación o golpe de calor.',
    recomendacion: 'Hidrátate constantemente, busca sombra entre las 11:00 y 16:00, usa protector solar y no dejes personas ni mascotas en autos.',
  },
  niebla: {
    etiqueta: 'niebla densa',
    descripcion: 'Visibilidad muy reducida en carreteras y caminos.',
    recomendacion: 'Disminuye la velocidad, usa luces bajas o antiniebla (nunca altas) y pospone traslados si la visibilidad es mínima.',
  },
  incendio: {
    etiqueta: 'riesgo de incendio',
    descripcion: 'Aire seco y viento fuerte que propagan fuego con rapidez.',
    recomendacion: 'Evita fogatas, quemas y colillas, y mantente atento a rutas de evacuación oficiales.',
  },
  costa: {
    etiqueta: 'oleaje y costa',
    descripcion: 'Oleaje peligroso y corrientes de resaca capaces de arrastrar mar adentro.',
    recomendacion: 'No entres al mar si hay bandera de advertencia, aléjate de escolleras y sigue las indicaciones de guardavidas.',
  },
  aire: {
    etiqueta: 'calidad del aire',
    descripcion: 'Presencia alta de humo, polvo o partículas irritantes en el ambiente.',
    recomendacion: 'Evita ejercicio intenso al aire libre, cierra ventanas y utiliza mascarilla filtrante si eres sensible.',
  },
  general: {
    etiqueta: 'alerta meteorológica',
    descripcion: 'Condición climática adversa emitida por el servicio meteorológico oficial.',
    recomendacion: 'Evita exponerte sin necesidad al aire libre y sigue las recomendaciones locales vigentes.',
  },
}

const REGLAS_CATEGORIA: { categoria: CategoriaAlerta; palabras: string[] }[] = [
  { categoria: 'tornado', palabras: ['tornado'] },
  { categoria: 'ciclon', palabras: ['hurricane', 'tropical storm', 'typhoon', 'huracán', 'huracan', 'ciclón', 'ciclon', 'tormenta tropical', 'tifón'] },
  { categoria: 'inundacion', palabras: ['flood', 'inundaci'] },
  { categoria: 'invierno', palabras: ['winter', 'blizzard', 'ice storm', 'freeze', 'frost', 'cold', 'wind chill', 'snow', 'invernal', 'ventisca', 'hielo', 'helada', 'escarcha', 'frío', 'frio'] },
  { categoria: 'tormenta', palabras: ['thunderstorm', 'tormenta', 'severe weather'] },
  { categoria: 'viento', palabras: ['wind', 'gale', 'viento', 'vendaval'] },
  { categoria: 'calor', palabras: ['heat', 'calor'] },
  { categoria: 'niebla', palabras: ['fog', 'niebla'] },
  { categoria: 'incendio', palabras: ['fire', 'red flag', 'incendio'] },
  { categoria: 'costa', palabras: ['surf', 'rip', 'marine', 'oleaje', 'resaca', 'costa', 'marino'] },
  { categoria: 'aire', palabras: ['air quality', 'dust', 'smoke', 'aire', 'polvo'] },
]

const CATEGORIAS_VALIDAS = new Set<string>(Object.keys(GUIAS))

export function categoriaDeAlerta(a: Pick<Alerta, 'categoria' | 'evento'>): CategoriaAlerta {
  const cat = a.categoria?.toLowerCase()
  if (cat && CATEGORIAS_VALIDAS.has(cat)) return cat as CategoriaAlerta
  const e = a.evento.toLowerCase()
  for (const regla of REGLAS_CATEGORIA) {
    if (regla.palabras.some((p) => e.includes(p))) return regla.categoria
  }
  return 'general'
}

export interface InfoTipoAlerta {
  tipo: TipoAlerta
  titulo: string
  corto: string
  explicacion: string
}

const INFO_TIPOS: Record<Exclude<TipoAlerta, 'general'>, InfoTipoAlerta> = {
  vigilancia: {
    tipo: 'vigilancia',
    titulo: 'Vigilancia (Watch): prepárate',
    corto: 'Vigilancia',
    explicacion: 'Las condiciones atmosféricas son favorables para que ocurra el fenómeno, aunque todavía no está confirmado. Prepara tu plan y sigue avisos locales.',
  },
  aviso: {
    tipo: 'aviso',
    titulo: 'Aviso (Warning): actúa de inmediato',
    corto: 'Aviso',
    explicacion: 'El fenómeno está ocurriendo, fue detectado por radar o es inminente en tu zona. Toma medidas de protección sin demora.',
  },
  aviso_informativo: {
    tipo: 'aviso_informativo',
    titulo: 'Aviso informativo (Advisory): ten precaución',
    corto: 'Aviso informativo',
    explicacion: 'Condiciones esperadas que pueden causar molestias, retrasos o riesgo moderado si no se toman precauciones.',
  },
}

export function explicacionTipoAlerta(a: Pick<Alerta, 'tipo' | 'evento' | 'eventoOriginal'>): InfoTipoAlerta | null {
  const raw = a.tipo?.toLowerCase()
  if (raw === 'vigilancia' || raw === 'aviso' || raw === 'aviso_informativo') {
    return INFO_TIPOS[raw]
  }
  const src = `${a.eventoOriginal ?? ''} ${a.evento}`.toLowerCase()
  if (src.includes('watch') || src.startsWith('vigilancia')) return INFO_TIPOS.vigilancia
  if (src.includes('warning') || src.startsWith('advertencia')) return INFO_TIPOS.aviso
  if (src.includes('advisory') || src.startsWith('aviso')) return INFO_TIPOS.aviso_informativo
  return null
}

export function detalleDeAlerta(a: Alerta): {
  categoria: CategoriaAlerta
  etiqueta: string
  significado: string
  descripcion: string
  recomendacion: string
  tipoInfo: InfoTipoAlerta | null
} {
  const categoria = categoriaDeAlerta(a)
  const base = GUIAS[categoria]
  return {
    categoria,
    etiqueta: base.etiqueta,
    significado: base.descripcion,
    descripcion: a.descripcion?.trim() || base.descripcion,
    recomendacion: a.recomendacion?.trim() || base.recomendacion,
    tipoInfo: explicacionTipoAlerta(a),
  }
}

export type NivelSeveridad = 'extrema' | 'severa' | 'moderada' | 'menor' | 'general'

export function nivelSeveridad(severidad: string): NivelSeveridad {
  const s = severidad.trim().toLowerCase()
  if (s.includes('extrem')) return 'extrema'
  if (s.includes('sever')) return 'severa'
  if (s.includes('moder')) return 'moderada'
  if (s.includes('menor')) return 'menor'
  return 'general'
}
