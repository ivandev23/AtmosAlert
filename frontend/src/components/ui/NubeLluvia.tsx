import { useId } from 'react'
import { cieloDia, type NivelLluviaDia } from '../../lib/lluvia'
import './nubeLluvia.css'

interface Props {
  nivel: NivelLluviaDia
  conSol: boolean
  etiqueta: string
  /** Sin el recuadro de cielo, para dibujarla grande sobre un fondo que ya tiene ese color. */
  sinCielo?: boolean
  className?: string
}

interface Lluvia {
  xs: number[]
  largo: number
  retrasos: number[]
}

// Retrasos sin orden para que las gotas no caigan en fila; la velocidad la pone el CSS por nivel.
const LLUVIA: Record<Exclude<NivelLluviaDia, 'seco'>, Lluvia> = {
  ligera: { xs: [25, 33, 41], largo: 6, retrasos: [0, 0.7, 1.2] },
  moderada: { xs: [21, 27, 33, 39, 45], largo: 7, retrasos: [0, 0.45, 0.15, 0.65, 0.3] },
  fuerte: { xs: [18, 23.5, 29, 34.5, 40, 45.5, 51], largo: 8, retrasos: [0, 0.3, 0.12, 0.42, 0.2, 0.5, 0.06] },
}

/**
 * Ícono de lluvia diaria: nube blanca rellena sobre un recuadro de cielo.
 * El cielo lleva el color de la intensidad para que la nube blanca se lea sobre los fondos de vidrio claros.
 */
export function NubeLluvia({ nivel, conSol, etiqueta, sinCielo = false, className }: Props) {
  const base = useId().replace(/:/g, '')
  const idCielo = `cielo-${base}`
  const idNube = `nube-${base}`
  const cielo = cieloDia(nivel, conSol)
  const lluvia = nivel === 'seco' ? null : LLUVIA[nivel]
  // Sin gotas, la nube baja al centro del recuadro; con sol se corre para dejarlo asomar.
  const posNube = lluvia ? 'translate(0 0)' : conSol ? 'translate(-3 7)' : 'translate(0 6)'

  return (
    <svg
      className={`nube-lluvia nube-lluvia--${nivel} nube-lluvia--cielo-${cielo}${sinCielo ? ' nube-lluvia--sin-cielo' : ''}${className ? ` ${className}` : ''}`}
      viewBox="0 0 64 64"
      role="img"
      aria-label={etiqueta}
      focusable="false"
    >
      <defs>
        <linearGradient id={idCielo} x1="0" y1="0" x2="0.4" y2="1">
          <stop offset="0" className="nube-lluvia__cielo-alto" />
          <stop offset="1" className="nube-lluvia__cielo-bajo" />
        </linearGradient>
        <linearGradient id={idNube} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" className="nube-lluvia__tono-alto" />
          <stop offset="1" className="nube-lluvia__tono-bajo" />
        </linearGradient>
      </defs>

      {!sinCielo && (
        <rect
          className={`nube-lluvia__cielo nube-lluvia__cielo--${cielo}`}
          width="64"
          height="64"
          rx="16"
          fill={`url(#${idCielo})`}
        />
      )}

      {conSol && (
        <g className="nube-lluvia__sol">
          <circle cx="42" cy="22" r="11" className="nube-lluvia__halo" />
          <circle cx="42" cy="22" r="7.5" />
        </g>
      )}

      <g transform={posNube}>
        <g className="nube-lluvia__cuerpo" fill={`url(#${idNube})`}>
          <circle cx="23" cy="29" r="8" />
          <circle cx="33" cy="23.5" r="11" />
          <circle cx="43" cy="29" r="7.5" />
          <rect x="14" y="27" width="37" height="12" rx="6" />
        </g>
      </g>

      {lluvia && (
        // La inclinación es del grupo: así la caída animada también sale en diagonal, como en la lluvia con viento.
        <g transform={nivel === 'fuerte' ? 'translate(10 0) skewX(-22)' : 'translate(6 0) skewX(-14)'}>
          {lluvia.xs.map((x, i) => (
            <line
              key={x}
              className="nube-lluvia__gota"
              x1={x}
              y1={44}
              x2={x}
              y2={44 + lluvia.largo}
              style={{ animationDelay: `${lluvia.retrasos[i]}s` }}
            />
          ))}
        </g>
      )}
    </svg>
  )
}
