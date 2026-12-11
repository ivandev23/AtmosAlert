import { Check } from 'lucide-react'
import { motion, useReducedMotion } from 'motion/react'
import type { EstadoIlustracion } from '../../lib/estadoDia'
import calorFoto from '../../assets/calor-extremo.webp'
import frioFoto from '../../assets/frio-abrigado.webp'
import lluviaFoto from '../../assets/lluvia-paraguas.webp'
import soleadoFoto from '../../assets/soleado-gafas.webp'
import './ilustraciones.css'

interface FotoConfig {
  foto: string
  alt: string
}

/** Un estado nuevo = una entrada aquí + su foto WebP + su regla en lib/estadoDia.ts. */
const FOTOS_ESTADO: Record<EstadoIlustracion, FotoConfig> = {
  lluvia: { foto: lluviaFoto, alt: 'Persona con paraguas: precaución por lluvia' },
  calor: { foto: calorFoto, alt: 'Persona hidratándose: precaución por calor intenso' },
  frio: { foto: frioFoto, alt: 'Persona abrigada: hace frío, sal con abrigo' },
  soleado: { foto: soleadoFoto, alt: 'Persona con gafas de sol: día soleado' },
}

/** Chulo verde minimalista que entra 0.15 s después del badge cuando todas las condiciones son óptimas. */
export function IndicadorOptimo({ retraso = 0 }: { retraso?: number }) {
  const reducido = useReducedMotion()
  return (
    <motion.span
      className="dia-optimo"
      role="img"
      aria-label="Condiciones óptimas para la actividad"
      initial={reducido ? false : { opacity: 0, scale: 0.75 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.3, delay: reducido ? 0 : retraso, ease: 'easeOut' }}
    >
      <Check size={24} strokeWidth={2.6} aria-hidden="true" />
    </motion.span>
  )
}

/** Foto editorial optimizada con corte diagonal para mostrar dentro del tooltip. */
export function FotoEstadoDia({ estado }: { estado: EstadoIlustracion }) {
  const { foto } = FOTOS_ESTADO[estado]
  return (
    <span className="ilu__diagonal" aria-hidden="true">
      <img className="ilu__foto" src={foto} alt="" />
    </span>
  )
}
