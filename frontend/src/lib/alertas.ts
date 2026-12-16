import type { Alerta, CategoriaAlerta } from '../types'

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
  invierno: {
    etiqueta: 'clima invernal',
    descripcion: 'Temperaturas bajo cero, nieve, escarcha o hielo que vuelven peligrosas las vías y aumentan el riesgo térmico.',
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

const CATEGORIAS_VALIDAS = new Set<string>(Object.keys(GUIAS))

export function categoriaDeAlerta(a: Pick<Alerta, 'categoria' | 'evento'>): CategoriaAlerta {
  const cat = a.categoria?.toLowerCase()
  if (cat && CATEGORIAS_VALIDAS.has(cat)) return cat as CategoriaAlerta
  const e = a.evento.toLowerCase()
  if (e.includes('tornado')) return 'tornado'
  if (e.includes('inundaci') || e.includes('flood')) return 'inundacion'
  if (e.includes('invernal') || e.includes('frío') || e.includes('frio') || e.includes('helada') || e.includes('winter') || e.includes('freeze')) return 'invierno'
  if (e.includes('tormenta') || e.includes('thunder')) return 'tormenta'
  if (e.includes('viento') || e.includes('hurac') || e.includes('wind')) return 'viento'
  if (e.includes('calor') || e.includes('heat')) return 'calor'
  if (e.includes('niebla') || e.includes('fog')) return 'niebla'
  if (e.includes('incendio') || e.includes('fire')) return 'incendio'
  if (e.includes('oleaje') || e.includes('resaca') || e.includes('costa') || e.includes('surf')) return 'costa'
  if (e.includes('aire') || e.includes('polvo') || e.includes('air') || e.includes('dust')) return 'aire'
  return 'general'
}

export function detalleDeAlerta(a: Alerta): { categoria: CategoriaAlerta; etiqueta: string; descripcion: string; recomendacion: string } {
  const categoria = categoriaDeAlerta(a)
  const base = GUIAS[categoria]
  return {
    categoria,
    etiqueta: base.etiqueta,
    descripcion: a.descripcion?.trim() || base.descripcion,
    recomendacion: a.recomendacion?.trim() || base.recomendacion,
  }
}
