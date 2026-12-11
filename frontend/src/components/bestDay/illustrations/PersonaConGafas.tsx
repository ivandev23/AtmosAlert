import { useId } from 'react'

const RAYOS = [0, 45, 90, 135, 180, 225, 270, 315].map((grados) => {
  const r = (grados * Math.PI) / 180
  const punto = (radio: number) => [(69 + radio * Math.cos(r)).toFixed(1), (27 + radio * Math.sin(r)).toFixed(1)]
  const [x1, y1] = punto(11.5)
  const [x2, y2] = punto(15)
  return { grados, x1, y1, x2, y2 }
})

/** Persona con gafas de sol y un sol al fondo. Los colores salen de variables CSS (ver ilustraciones.css). */
export function PersonaConGafas({ titulo }: { titulo: string }) {
  const recorte = `ilu-${useId().replace(/:/g, '')}`
  return (
    <svg className="ilu__svg" viewBox="0 0 96 96" role="img" aria-label={titulo}>
      <defs>
        <clipPath id={recorte}><circle cx="48" cy="48" r="46" /></clipPath>
      </defs>
      <circle className="ilu__bg" cx="48" cy="48" r="46" />
      <g clipPath={`url(#${recorte})`}>
        {/* sol */}
        <circle className="ilu__sun" cx="69" cy="27" r="8.5" />
        {RAYOS.map((r) => (
          <line key={r.grados} className="ilu__ray" x1={r.x1} y1={r.y1} x2={r.x2} y2={r.y2} />
        ))}

        {/* persona */}
        <path className="ilu__shirt" d="M12 100 C12 80 26 74 46 74 C66 74 80 80 80 100Z" />
        <rect className="ilu__skin" x="40" y="64" width="12" height="12" rx="5" />
        <circle className="ilu__skin" cx="31.5" cy="55" r="2.6" />
        <circle className="ilu__skin" cx="60.5" cy="55" r="2.6" />
        <circle className="ilu__skin" cx="46" cy="54" r="15" />
        <path className="ilu__hair" d="M31 52 C30 36 62 34 61 52 C58 44 50 41 46 41 C40 41 33 44 31 52Z" />

        {/* gafas */}
        <path className="ilu__line" d="M45 53.5 H47 M34 53 L31.5 52 M59 53 L60.5 52" />
        <rect className="ilu__lens" x="34" y="50" width="11" height="9" rx="4" />
        <rect className="ilu__lens" x="47" y="50" width="12" height="9" rx="4" />
        <polygon className="ilu__glint" points="37,51.5 39.5,51.5 37.5,57.5 35,57.5" />
        <polygon className="ilu__glint ilu__glint--2" points="50,51.5 52.5,51.5 50.5,57.5 48,57.5" />

        <path className="ilu__line" d="M41 63 Q46 68 51 63" />
      </g>
    </svg>
  )
}
