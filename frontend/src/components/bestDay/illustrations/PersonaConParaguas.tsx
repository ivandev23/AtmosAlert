import { useId } from 'react'

const GOTAS = [
  [10, 47], [19, 60], [74, 50], [83, 62], [90, 48],
] as const

/** Persona con paraguas. Los colores salen de variables CSS (ver ilustraciones.css). */
export function PersonaConParaguas({ titulo }: { titulo: string }) {
  const recorte = `ilu-${useId().replace(/:/g, '')}`
  return (
    <svg className="ilu__svg" viewBox="0 0 96 96" role="img" aria-label={titulo}>
      <defs>
        <clipPath id={recorte}><circle cx="48" cy="48" r="46" /></clipPath>
      </defs>
      <circle className="ilu__bg" cx="48" cy="48" r="46" />
      <g clipPath={`url(#${recorte})`}>
        <g>
          {GOTAS.map(([x, y], i) => (
            <line
              key={i}
              className="ilu__drop"
              x1={x} y1={y} x2={x - 1.6} y2={y + 5.5}
              style={{ animationDelay: `${i * 0.28}s` }}
            />
          ))}
        </g>

        {/* persona */}
        <path className="ilu__shirt" d="M8 100 C8 76 22 68 36 68 C50 68 64 76 64 100Z" />
        <rect className="ilu__skin" x="31" y="60" width="10" height="10" rx="4" />
        <circle className="ilu__skin" cx="36" cy="54" r="12" />
        <path className="ilu__hair" d="M24 52 C23 38 49 37 48 52 C45 45 40 43 36 43 C31 43 26 46 24 52Z" />
        <circle className="ilu__ink" cx="32" cy="55" r="1.3" />
        <circle className="ilu__ink" cx="40" cy="55" r="1.3" />
        <path className="ilu__line" d="M32.5 60 Q36 63 39.5 60" />
        <path className="ilu__sleeve" d="M44 79 L52 71" />

        {/* paraguas */}
        <path className="ilu__shaft" d="M54 40 V76 Q54 83 61 83 M54 22 V17" />
        <path
          className="ilu__canopy"
          d="M16 40 C16 16 92 16 92 40 Q82.5 33 73 40 Q63.5 33 54 40 Q44.5 33 35 40 Q25.5 33 16 40Z"
        />
        <circle className="ilu__skin" cx="54" cy="70" r="3.6" />
      </g>
    </svg>
  )
}
