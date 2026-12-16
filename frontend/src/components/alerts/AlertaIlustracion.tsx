import type { CategoriaAlerta } from '../../types'

function Escena({ categoria }: { categoria: CategoriaAlerta }) {
  switch (categoria) {
    case 'inundacion':
      return (
        <>
          <rect className="alerta-svg__fondo" width="180" height="120" fill="#dbeafe" />
          <path d="M52 28c0-10 9-18 20-18s20 8 20 18h18c9 0 16 7 16 15s-7 15-16 15H54c-10 0-18-7-18-15s7-15 16-15z" fill="#64748b" />
          <path d="M62 66l-4 12M84 66l-4 12M106 66l-4 12" stroke="#2563eb" strokeWidth="3" strokeLinecap="round" />
          <path d="M18 82l24-18 24 18v20H18z" fill="#f8fafc" stroke="#1e3a8a" strokeWidth="2.5" />
          <rect x="36" y="84" width="12" height="18" fill="#93c5fd" />
          <path d="M0 94c18-6 36 6 54 0s36 6 54 0 36 6 54 0 18 4 18 4v22H0z" fill="#2563eb" opacity="0.88" />
          <path d="M0 104c18-5 36 5 54 0s36 5 54 0 36 5 54 0 18 3 18 3v13H0z" fill="#1d4ed8" />
        </>
      )
    case 'ciclon':
      return (
        <>
          <rect className="alerta-svg__fondo" width="180" height="120" fill="#0f172a" />
          <circle cx="90" cy="60" r="52" fill="#1e3a8a" opacity="0.55" />
          <g className="alerta-svg__anim">
            <path
              d="M90 14c30 0 54 20 54 46 0 10-4 19-10 26-2-16-14-26-30-26 10-8 8-22-4-28-14-6-30 4-36 16C70 26 78 14 90 14z"
              fill="#e2e8f0"
            />
            <path
              d="M90 106c-30 0-54-20-54-46 0-10 4-19 10-26 2 16 14 26 30 26-10 8-8 22 4 28 14 6 30-4 36-16 4 22-4 34-26 34z"
              fill="#cbd5e1"
            />
            <circle cx="90" cy="60" r="10" fill="#0f172a" stroke="#f8fafc" strokeWidth="3" />
          </g>
        </>
      )
    case 'tornado':
      return (
        <>
          <rect className="alerta-svg__fondo" width="180" height="120" fill="#e2e8f0" />
          <path className="alerta-svg__anim" d="M30 22h120c-8 14-26 20-42 26 14 4 8 16-8 20 10 4 4 14-10 18 6 4 0 12-10 18H70c-6-6-2-14 4-18-12-4-16-14-4-18-14-4-18-16-6-20C46 42 36 34 30 22z" fill="#475569" />
          <path d="M124 84l18-14 18 14v24h-36z" fill="#fef2f2" stroke="#991b1b" strokeWidth="2.5" />
          <rect x="137" y="92" width="10" height="16" fill="#dc2626" />
          <rect y="108" width="180" height="12" fill="#334155" />
        </>
      )
    case 'tormenta':
      return (
        <>
          <rect className="alerta-svg__fondo" width="180" height="120" fill="#1e293b" />
          <path d="M48 40c0-11 10-20 22-20 10 0 18 6 21 14 3-2 7-3 11-3 12 0 22 9 22 20s-10 20-22 20H52c-11 0-20-8-20-18s7-13 16-13z" fill="#475569" />
          <path d="M92 66l-14 22h12l-6 22 22-28H93z" fill="#facc15" />
          <path d="M56 76l-4 14M124 76l-4 14" stroke="#60a5fa" strokeWidth="3" strokeLinecap="round" />
        </>
      )
    case 'invierno':
      return (
        <>
          <rect className="alerta-svg__fondo" width="180" height="120" fill="#e0f2fe" />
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
          <rect className="alerta-svg__fondo" width="180" height="120" fill="#ffedd5" />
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
          <rect className="alerta-svg__fondo" width="180" height="120" fill="#ecfeff" />
          <path d="M24 44h72c10 0 14-12 4-16-6-2-12 2-12 7" fill="none" stroke="#0891b2" strokeWidth="4.5" strokeLinecap="round" />
          <path d="M18 64h94c10 0 14 12 4 16-6 2-12-2-12-7" fill="none" stroke="#0e7490" strokeWidth="4.5" strokeLinecap="round" />
          <path d="M138 104c0-18 8-30 16-42" fill="none" stroke="#78350f" strokeWidth="5" strokeLinecap="round" />
          <ellipse cx="156" cy="54" rx="18" ry="12" transform="rotate(-18 156 54)" fill="#15803d" />
        </>
      )
    case 'niebla':
      return (
        <>
          <rect className="alerta-svg__fondo" width="180" height="120" fill="#f1f5f9" />
          <path d="M58 120l22-48h20l22 48z" fill="#334155" />
          <line x1="90" y1="80" x2="90" y2="116" stroke="#facc15" strokeWidth="3" strokeDasharray="8 6" />
          <g className="alerta-svg__anim" stroke="#64748b" strokeWidth="6" strokeLinecap="round" opacity="0.88">
            <line x1="26" y1="30" x2="146" y2="30" />
            <line x1="42" y1="50" x2="158" y2="50" />
            <line x1="20" y1="70" x2="132" y2="70" />
            <line x1="36" y1="90" x2="150" y2="90" />
          </g>
        </>
      )
    case 'incendio':
      return (
        <>
          <rect className="alerta-svg__fondo" width="180" height="120" fill="#fef3c7" />
          <path d="M24 108l14-42 14 42zM126 108l14-44 14 44zM146 108l12-34 12 34z" fill="#78350f" opacity="0.7" />
          <g className="alerta-svg__anim">
            <path d="M90 18c18 22 28 38 28 56 0 17-12 30-28 30s-28-13-28-30c0-12 6-24 14-34 2 10 8 14 14 14-4-12-4-24 0-36z" fill="#ea580c" />
            <path d="M90 54c10 12 14 22 14 32 0 9-6 16-14 16s-14-7-14-16c0-8 4-16 14-32z" fill="#facc15" />
          </g>
        </>
      )
    case 'costa':
      return (
        <>
          <rect className="alerta-svg__fondo" width="180" height="120" fill="#dbeafe" />
          <path d="M10 82c26-26 54-28 74-6 16 18 38 14 54 2 12-10 24-10 34 0v42H10z" fill="#0284c7" />
          <path d="M24 72c18-16 38-16 52-2" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" />
          <line x1="138" y1="22" x2="138" y2="72" stroke="#334155" strokeWidth="4" strokeLinecap="round" />
          <path d="M138 24l26 9-26 9z" fill="#dc2626" />
        </>
      )
    case 'aire':
      return (
        <>
          <rect className="alerta-svg__fondo" width="180" height="120" fill="#f3f4f6" />
          <path d="M36 52c0-12 11-20 24-20 10 0 19 6 22 14 4-2 8-3 12-3 13 0 23 9 23 20s-10 20-23 20H40c-12 0-21-8-21-18s7-13 17-13z" fill="#9ca3af" />
          <circle cx="136" cy="40" r="6" fill="#6b7280" />
          <circle cx="148" cy="58" r="4" fill="#6b7280" />
          <circle cx="130" cy="72" r="5" fill="#6b7280" />
        </>
      )
    default:
      return (
        <>
          <rect className="alerta-svg__fondo" width="180" height="120" fill="#fef2f2" />
          <path d="M90 22l50 80H40z" fill="#dc2626" stroke="#991b1b" strokeWidth="3" strokeLinejoin="round" />
          <line x1="90" y1="50" x2="90" y2="74" stroke="#fff" strokeWidth="6" strokeLinecap="round" />
          <circle cx="90" cy="87" r="4" fill="#fff" />
        </>
      )
  }
}

interface Props {
  categoria: CategoriaAlerta
  etiqueta: string
  className?: string
  tamano?: 'card' | 'modal'
  prefijoAlt?: string
}

/** Ilustración vectorial ligera por tipo de fenómeno meteorológico. */
export function AlertaIlustracion({
  categoria,
  etiqueta,
  className = 'alerta-modal__ilustracion',
  tamano = 'modal',
  prefijoAlt = 'Ilustración de referencia',
}: Props) {
  return (
    <svg
      className={`alerta-ilustracion alerta-ilustracion--${categoria} ${className}`}
      data-tamano={tamano}
      viewBox="0 0 180 120"
      role="img"
      aria-label={`${prefijoAlt}: ${etiqueta}`}
    >
      <Escena categoria={categoria} />
    </svg>
  )
}
