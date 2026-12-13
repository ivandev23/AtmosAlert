import { Check } from 'lucide-react'
import { motion, useReducedMotion } from 'motion/react'
import type { ActividadId } from '../../types'
import type { EstadoIlustracion } from '../../lib/estadoDia'
import calorFoto from '../../assets/calor-extremo.webp'
import frioFoto from '../../assets/frio-abrigado.webp'
import lluviaFoto from '../../assets/lluvia-paraguas.webp'
import soleadoFoto from '../../assets/soleado-gafas.webp'
import correrFoto from '../../assets/actividad-correr.webp'
import motoFoto from '../../assets/actividad-moto.webp'
import picnicFoto from '../../assets/actividad-picnic.webp'
import viajeFoto from '../../assets/actividad-viaje.webp'
import ciclismoFoto from '../../assets/actividad-ciclismo.webp'
import playaFoto from '../../assets/actividad-playa.webp'
import senderismoFoto from '../../assets/actividad-senderismo.webp'
import './ilustraciones.css'

interface FotoConfig {
  foto: string
  alt: string
}

/** Fotos para alertas o precauciones climáticas. */
const FOTOS_ESTADO: Record<EstadoIlustracion, FotoConfig> = {
  lluvia: { foto: lluviaFoto, alt: 'Persona con paraguas: precaución por lluvia' },
  calor: { foto: calorFoto, alt: 'Persona hidratándose: precaución por calor intenso' },
  frio: { foto: frioFoto, alt: 'Persona abrigada: hace frío, sal con abrigo' },
  soleado: { foto: soleadoFoto, alt: 'Persona con gafas de sol: día soleado' },
}

/** Foto específica según la actividad seleccionada para días sin alerta ni precaución climática. */
const FOTOS_ACTIVIDAD: Record<ActividadId, FotoConfig> = {
  correr: { foto: correrFoto, alt: 'Persona corriendo al aire libre' },
  moto: { foto: motoFoto, alt: 'Motociclista en carretera' },
  picnic: { foto: picnicFoto, alt: 'Picnic al aire libre sobre el césped' },
  viaje: { foto: viajeFoto, alt: 'Viaje por carretera panorámica' },
  ciclismo: { foto: ciclismoFoto, alt: 'Ciclista en ruta al aire libre' },
  playa: { foto: playaFoto, alt: 'Playa soleada con agua turquesa' },
  senderismo: { foto: senderismoFoto, alt: 'Persona haciendo senderismo en montaña' },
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
export function FotoEstadoDia({
  estado,
  actividad,
}: {
  estado: EstadoIlustracion | null
  actividad?: ActividadId
}) {
  const config =
    estado && estado !== 'soleado'
      ? FOTOS_ESTADO[estado]
      : actividad
        ? FOTOS_ACTIVIDAD[actividad]
        : estado
          ? FOTOS_ESTADO[estado]
          : null

  if (!config) return null
  return (
    <span className="ilu__diagonal" aria-hidden="true">
      <img className="ilu__foto" src={config.foto} alt="" data-estado={estado ?? actividad} />
    </span>
  )
}
