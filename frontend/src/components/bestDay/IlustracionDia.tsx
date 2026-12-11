import type { ComponentType } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import type { EstadoIlustracion } from '../../lib/estadoDia'
import { PersonaAbrigada } from './illustrations/PersonaAbrigada'
import { PersonaConGafas } from './illustrations/PersonaConGafas'
import { PersonaConParaguas } from './illustrations/PersonaConParaguas'
import './ilustraciones.css'

interface Ilustracion {
  Figura: ComponentType<{ titulo: string }>
  alt: string
}

/** Un estado nuevo = una entrada aquí + su SVG + su regla en lib/estadoDia.ts. */
const ILUSTRACIONES: Record<EstadoIlustracion, Ilustracion> = {
  lluvia: { Figura: PersonaConParaguas, alt: 'Persona con paraguas: precaución por lluvia' },
  frio: { Figura: PersonaAbrigada, alt: 'Persona abrigada: hace frío, sal con abrigo' },
  soleado: { Figura: PersonaConGafas, alt: 'Persona con gafas de sol: día soleado' },
}

interface Props {
  estado: EstadoIlustracion
  /** Segundos de espera antes de aparecer (para que entre después del badge). */
  retraso?: number
  className?: string
}

export function IlustracionDia({ estado, retraso = 0, className = '' }: Props) {
  const reducido = useReducedMotion()
  const { Figura, alt } = ILUSTRACIONES[estado]

  return (
    <motion.div
      className={`ilu ilu--${estado} ${className}`.trim()}
      data-estado={estado}
      initial={reducido ? false : { opacity: 0, scale: 0.85 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.25, delay: reducido ? 0 : retraso, ease: 'easeOut' }}
    >
      <Figura titulo={alt} />
    </motion.div>
  )
}
