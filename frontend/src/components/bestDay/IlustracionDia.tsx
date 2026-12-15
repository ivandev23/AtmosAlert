import { Check, CircleX, Snowflake, Sun, TriangleAlert } from 'lucide-react'
import { motion, useReducedMotion } from 'motion/react'
import type { ActividadId } from '../../types'
import { obtenerFotoActividad, type ClimaFoto } from '../../lib/fotosActividad'
import './ilustraciones.css'

export type { ClimaFoto }
export type NivelFoto = 'normal' | 'precaucion' | 'peligro' | 'frio' | 'uv'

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

const ICONOS_NIVEL = {
  peligro: CircleX,
  frio: Snowflake,
  uv: Sun,
  precaucion: TriangleAlert,
} as const

/** Foto editorial acorde al clima real (lluvia, calor, frío, viento o normal) y marco visual de alerta. */
export function FotoEstadoDia({
  actividad,
  clima = 'normal',
  nivel = 'normal',
}: {
  actividad: ActividadId
  clima?: ClimaFoto
  nivel?: NivelFoto
}) {
  const esAdverso = nivel !== 'normal'
  const config = obtenerFotoActividad(actividad, clima)
  const clave = clima === 'normal' ? actividad : `${actividad}-${clima}`
  const IconoAviso = nivel === 'normal' ? null : ICONOS_NIVEL[nivel]

  return (
    <span className={`ilu__marco ilu__marco--${nivel}`} aria-hidden="true">
      <span className="ilu__diagonal">
        <img className="ilu__foto" src={config.foto} alt="" data-estado={clave} />
      </span>
      {esAdverso && IconoAviso && (
        <span className="ilu__aviso">
          <IconoAviso size={13} strokeWidth={2.5} />
        </span>
      )}
    </span>
  )
}
