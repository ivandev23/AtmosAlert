import type { Alerta, CategoriaAlerta } from '../../types'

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

function Escena({ categoria }: { categoria: CategoriaAlerta }) {
  switch (categoria) {
    case 'inundacion':
      return (
        <>
          <rect width="180" height="120" fill="#dbeafe" />
          <path d="M52 28c0-10 9-18 20-18s20 8 20 18h18c9 0 16 7 16 15s-7 15-16 15H54c-10 0-18-7-18-15s7-15 16-15z" fill="#64748b" />
          <path d="M62 66l-4 12M84 66l-4 12M106 66l-4 12" stroke="#2563eb" strokeWidth="3" strokeLinecap="round" />
          <path d="M18 82l24-18 24 18v20H18z" fill="#f8fafc" stroke="#1e3a8a" strokeWidth="2.5" />
          <rect x="36" y="84" width="12" height="18" fill="#93c5fd" />
          <path d="M0 94c18-6 36 6 54 0s36 6 54 0 36 6 54 0 18 4 18 4v22H0z" fill="#2563eb" opacity="0.88" />
          <path d="M0 104c18-5 36 5 54 0s36 5 54 0 36 5 54 0 18 3 18 3v13H0z" fill="#1d4ed8" />
        </>
      )
    case 'tornado':
      return (
        <>
          <rect width="180" height="120" fill="#e2e8f0" />
          <path d="M30 22h120c-8 14-26 20-42 26 14 4 8 16-8 20 10 4 4 14-10 18 6 4 0 12-10 18H70c-6-6-2-14 4-18-12-4-16-14-4-18-14-4-18-16-6-20C46 42 36 34 30 22z" fill="#475569" />
          <path d="M124 84l18-14 18 14v24h-36z" fill="#fef2f2" stroke="#991b1b" strokeWidth="2.5" />
          <rect x="137" y="92" width="10" height="16" fill="#dc2626" />
          <rect y="108" width="180" height="12" fill="#334155" />
        </>
      )
    case 'tormenta':
      return (
        <>
          <rect width="180" height="120" fill="#1e293b" />
          <path d="M48 40c0-11 10-20 22-20 10 0 18 6 21 14 3-2 7-3 11-3 12 0 22 9 22 20s-10 20-22 20H52c-11 0-20-8-20-18s7-13 16-13z" fill="#475569" />
          <path d="M92 66l-14 22h12l-6 22 22-28H93z" fill="#facc15" />
          <path d="M56 76l-4 14M124 76l-4 14" stroke="#60a5fa" strokeWidth="3" strokeLinecap="round" />
        </>
      )
    case 'invierno':
      return (
        <>
          <rect width="180" height="120" fill="#e0f2fe" />
          <g stroke="#0284c7" strokeWidth="4" strokeLinecap="round">
            <line x1="90" y1="22" x2="90" y2="86" />
            <line x1="62" y1="38" x2="118" y2="70" />
            <line x1="118" y1="38" x2="62" y2="70" />
            <path d="M82 30l8 8 8-8M82 78l8-8 8 8" fill="none" />
          </g>
          <path d="M0 98c40-10 80 8 120-2s42 4 60 2v22H0z" fill="#bae6fd" />
          <circle cx="42" cy="36" r="3" fill="#38bdf8" />
          <circle cx="142" cy="44" r="3.5" fill="#38bdf8" />
          <circle cx="128" cy="24" r="2.5" fill="#38bdf8" />
        </>
      )
    case 'calor':
      return (
        <>
          <rect width="180" height="120" fill="#ffedd5" />
          <circle cx="72" cy="54" r="24" fill="#f97316" />
          <g stroke="#ea580c" strokeWidth="3.5" strokeLinecap="round">
            <line x1="72" y1="18" x2="72" y2="25" />
            <line x1="72" y1="83" x2="72" y2="90" />
            <line x1="36" y1="54" x2="43" y2="54" />
            <line x1="101" y1="54" x2="108" y2="54" />
            <line x1="47" y1="29" x2="52" y2="34" />
            <line x1="92" y1="74" x2="97" y2="79" />
          </g>
          <rect x="128" y="24" width="16" height="66" rx="8" fill="#fff" stroke="#dc2626" strokeWidth="3" />
          <circle cx="136" cy="86" r="11" fill="#dc2626" />
          <rect x="133" y="36" width="6" height="44" rx="3" fill="#dc2626" />
        </>
      )
    case 'viento':
      return (
        <>
          <rect width="180" height="120" fill="#ecfeff" />
          <path d="M24 44h72c10 0 14-12 4-16-6-2-12 2-12 7" fill="none" stroke="#0891b2" strokeWidth="4.5" strokeLinecap="round" />
          <path d="M18 64h94c10 0 14 12 4 16-6 2-12-2-12-7" fill="none" stroke="#0e7490" strokeWidth="4.5" strokeLinecap="round" />
          <path d="M138 104c0-18 8-30 16-42" fill="none" stroke="#78350f" strokeWidth="5" strokeLinecap="round" />
          <ellipse cx="156" cy="54" rx="18" ry="12" transform="rotate(-18 156 54)" fill="#15803d" />
        </>
      )
    case 'niebla':
      return (
        <>
          <rect width="180" height="120" fill="#f1f5f9" />
          <g stroke="#64748b" strokeWidth="6" strokeLinecap="round" opacity="0.8">
            <line x1="26" y1="34" x2="146" y2="34" />
            <line x1="42" y1="54" x2="158" y2="54" />
            <line x1="20" y1="74" x2="132" y2="74" />
            <line x1="36" y1="94" x2="150" y2="94" />
          </g>
        </>
      )
    case 'incendio':
      return (
        <>
          <rect width="180" height="120" fill="#fef3c7" />
          <path d="M90 18c18 22 28 38 28 56 0 17-12 30-28 30s-28-13-28-30c0-12 6-24 14-34 2 10 8 14 14 14-4-12-4-24 0-36z" fill="#ea580c" />
          <path d="M90 54c10 12 14 22 14 32 0 9-6 16-14 16s-14-7-14-16c0-8 4-16 14-32z" fill="#facc15" />
        </>
      )
    case 'costa':
      return (
        <>
          <rect width="180" height="120" fill="#dbeafe" />
          <path d="M10 82c26-26 54-28 74-6 16 18 38 14 54 2 12-10 24-10 34 0v42H10z" fill="#0284c7" />
          <path d="M24 72c18-16 38-16 52-2" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" />
          <line x1="138" y1="22" x2="138" y2="72" stroke="#334155" strokeWidth="4" strokeLinecap="round" />
          <path d="M138 24l26 9-26 9z" fill="#dc2626" />
        </>
      )
    case 'aire':
      return (
        <>
          <rect width="180" height="120" fill="#f3f4f6" />
          <path d="M36 52c0-12 11-20 24-20 10 0 19 6 22 14 4-2 8-3 12-3 13 0 23 9 23 20s-10 20-23 20H40c-12 0-21-8-21-18s7-13 17-13z" fill="#9ca3af" />
          <circle cx="136" cy="40" r="6" fill="#6b7280" />
          <circle cx="148" cy="58" r="4" fill="#6b7280" />
          <circle cx="130" cy="72" r="5" fill="#6b7280" />
        </>
      )
    default:
      return (
        <>
          <rect width="180" height="120" fill="#fef2f2" />
          <path d="M90 22l50 80H40z" fill="#dc2626" stroke="#991b1b" strokeWidth="3" strokeLinejoin="round" />
          <line x1="90" y1="50" x2="90" y2="74" stroke="#fff" strokeWidth="6" strokeLinecap="round" />
          <circle cx="90" cy="87" r="4" fill="#fff" />
        </>
      )
  }
}

/** Ilustración vectorial ligera para mostrar el fenómeno en el diálogo de detalle de alertas. */
export function AlertaIlustracion({ categoria, etiqueta }: { categoria: CategoriaAlerta; etiqueta: string }) {
  return (
    <svg
      className="alerta-modal__ilustracion"
      viewBox="0 0 180 120"
      role="img"
      aria-label={`Ilustración de referencia: ${etiqueta}`}
    >
      <Escena categoria={categoria} />
    </svg>
  )
}
