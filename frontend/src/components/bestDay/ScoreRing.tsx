import { motion, useReducedMotion } from 'motion/react'
import { AnimatedNumber } from '../ui/AnimatedNumber'
import type { Recomendacion } from '../../types'

const R = 34
const C = 2 * Math.PI * R

export function ScoreRing({ puntaje, recomendacion }: { puntaje: number; recomendacion: Recomendacion }) {
  const reducido = useReducedMotion()
  return (
    <div className={`ring ring--${recomendacion}`} role="img" aria-label={`Puntaje ${puntaje} de 100`}>
      <svg viewBox="0 0 80 80" aria-hidden="true">
        <circle cx="40" cy="40" r={R} className="ring__track" fill="none" strokeWidth="8" />
        <motion.circle
          cx="40" cy="40" r={R} className="ring__value" fill="none" strokeWidth="8" strokeLinecap="round"
          strokeDasharray={C} transform="rotate(-90 40 40)"
          initial={{ strokeDashoffset: reducido ? C * (1 - puntaje / 100) : C }}
          animate={{ strokeDashoffset: C * (1 - puntaje / 100) }}
          transition={{ duration: reducido ? 0 : 0.9, ease: 'easeOut' }}
        />
      </svg>
      <span className="ring__num" aria-hidden="true">
        <AnimatedNumber value={puntaje} />
      </span>
    </div>
  )
}
