import { useId } from 'react'
import type { NivelLluviaDia } from '../../lib/lluvia'
import './nubeLluvia.css'

interface Props {
  nivel: NivelLluviaDia
  conSol: boolean
  etiqueta: string
  className?: string
}

interface Gota {
  x: number
  alto: number
  retraso: number
}

// Retrasos sin orden para que las gotas no caigan en fila; la velocidad la pone el CSS por nivel.
const GOTAS: Record<NivelLluviaDia, Gota[]> = {
  seco: [],
  ligera: [
    { x: 86, alto: 12, retraso: 0 },
    { x: 110, alto: 12, retraso: 0.7 },
    { x: 134, alto: 12, retraso: 1.2 },
  ],
  moderada: [
    { x: 72, alto: 16, retraso: 0 },
    { x: 92, alto: 16, retraso: 0.45 },
    { x: 112, alto: 16, retraso: 0.15 },
    { x: 132, alto: 16, retraso: 0.65 },
    { x: 152, alto: 16, retraso: 0.3 },
  ],
  fuerte: [
    { x: 64, alto: 20, retraso: 0 },
    { x: 80, alto: 20, retraso: 0.3 },
    { x: 96, alto: 20, retraso: 0.12 },
    { x: 112, alto: 20, retraso: 0.42 },
    { x: 128, alto: 20, retraso: 0.2 },
    { x: 144, alto: 20, retraso: 0.5 },
    { x: 160, alto: 20, retraso: 0.06 },
  ],
}

/** Nubecita del pronóstico: misma silueta que WeatherCloud, con degradado y gotas según la intensidad. */
export function NubeLluvia({ nivel, conSol, etiqueta, className }: Props) {
  const idDegradado = `nube-${useId().replace(/:/g, '')}`
  const gotas = GOTAS[nivel]

  return (
    <svg
      className={`nube-lluvia nube-lluvia--${nivel}${className ? ` ${className}` : ''}`}
      viewBox="34 4 152 150"
      role="img"
      aria-label={etiqueta}
      focusable="false"
    >
      <defs>
        <linearGradient id={idDegradado} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" className="nube-lluvia__tono-alto" />
          <stop offset="1" className="nube-lluvia__tono-bajo" />
        </linearGradient>
      </defs>

      {conSol && (
        <g className="nube-lluvia__sol">
          <circle cx="160" cy="40" r="34" className="nube-lluvia__halo" />
          <circle cx="160" cy="40" r="24" />
        </g>
      )}

      <g className="nube-lluvia__cuerpo" fill={`url(#${idDegradado})`}>
        <circle cx="74" cy="64" r="26" />
        <circle cx="146" cy="64" r="24" />
        <circle cx="110" cy="48" r="36" />
        <rect x="58" y="58" width="104" height="32" rx="16" />
      </g>

      {gotas.length > 0 && (
        // En lluvia fuerte la inclinación es del grupo: así la caída animada también sale en diagonal.
        <g transform={nivel === 'fuerte' ? 'translate(28 0) skewX(-14)' : undefined}>
          {gotas.map((g) => (
            <rect
              key={g.x}
              className="nube-lluvia__gota"
              x={g.x - 3}
              y={100}
              width={6}
              height={g.alto}
              rx={3}
              style={{ animationDelay: `${g.retraso}s` }}
            />
          ))}
        </g>
      )}
    </svg>
  )
}
