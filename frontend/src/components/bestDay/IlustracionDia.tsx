import { Check, CircleX, TriangleAlert } from 'lucide-react'
import { motion, useReducedMotion } from 'motion/react'
import type { ActividadId } from '../../types'
import correrFoto from '../../assets/actividad-correr.webp'
import motoFoto from '../../assets/actividad-moto.webp'
import picnicFoto from '../../assets/actividad-picnic.webp'
import viajeFoto from '../../assets/actividad-viaje.webp'
import ciclismoFoto from '../../assets/actividad-ciclismo.webp'
import playaFoto from '../../assets/actividad-playa.webp'
import senderismoFoto from '../../assets/actividad-senderismo.webp'
import correrPrecFoto from '../../assets/actividad-correr-precaucion.webp'
import motoPrecFoto from '../../assets/actividad-moto-precaucion.webp'
import picnicPrecFoto from '../../assets/actividad-picnic-precaucion.webp'
import viajePrecFoto from '../../assets/actividad-viaje-precaucion.webp'
import ciclismoPrecFoto from '../../assets/actividad-ciclismo-precaucion.webp'
import playaPrecFoto from '../../assets/actividad-playa-precaucion.webp'
import senderismoPrecFoto from '../../assets/actividad-senderismo-precaucion.webp'
import './ilustraciones.css'

export type NivelFoto = 'normal' | 'precaucion' | 'peligro'

interface FotoConfig {
  foto: string
  alt: string
}

/** Foto de la actividad en condiciones normales. */
const FOTOS_ACTIVIDAD: Record<ActividadId, FotoConfig> = {
  correr: { foto: correrFoto, alt: 'Persona corriendo al aire libre' },
  moto: { foto: motoFoto, alt: 'Motociclista en carretera' },
  picnic: { foto: picnicFoto, alt: 'Picnic al aire libre sobre el césped' },
  viaje: { foto: viajeFoto, alt: 'Viaje por carretera panorámica' },
  ciclismo: { foto: ciclismoFoto, alt: 'Ciclista en ruta al aire libre' },
  playa: { foto: playaFoto, alt: 'Playa soleada con agua turquesa' },
  senderismo: { foto: senderismoFoto, alt: 'Persona haciendo senderismo en montaña' },
}

/** Foto de la misma actividad equipada o resguardada ante clima adverso. */
const FOTOS_PRECAUCION: Record<ActividadId, FotoConfig> = {
  correr: { foto: correrPrecFoto, alt: 'Corredor con cortaviento bajo clima adverso' },
  moto: { foto: motoPrecFoto, alt: 'Motociclista con impermeable en vía húmeda' },
  picnic: { foto: picnicPrecFoto, alt: 'Picnic resguardado bajo techo por el clima' },
  viaje: { foto: viajePrecFoto, alt: 'Vehículo en carretera con luces encendidas bajo clima adverso' },
  ciclismo: { foto: ciclismoPrecFoto, alt: 'Ciclista con impermeable y luz en ruta adversa' },
  playa: { foto: playaPrecFoto, alt: 'Playa con bandera de precaución por viento u oleaje' },
  senderismo: { foto: senderismoPrecFoto, alt: 'Senderista con impermeable y bastones en montaña nublada' },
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

/** Foto editorial con marco de precaución o peligro según las condiciones del día. */
export function FotoEstadoDia({
  actividad,
  nivel = 'normal',
}: {
  actividad: ActividadId
  nivel?: NivelFoto
}) {
  const esAdverso = nivel !== 'normal'
  const config = esAdverso ? FOTOS_PRECAUCION[actividad] : FOTOS_ACTIVIDAD[actividad]
  const clave = esAdverso ? `${actividad}-precaucion` : actividad
  const IconoAviso = nivel === 'peligro' ? CircleX : TriangleAlert

  return (
    <span className={`ilu__marco ilu__marco--${nivel}`} aria-hidden="true">
      <span className="ilu__diagonal">
        <img className="ilu__foto" src={config.foto} alt="" data-estado={clave} />
      </span>
      {esAdverso && (
        <span className="ilu__aviso">
          <IconoAviso size={13} strokeWidth={2.5} />
        </span>
      )}
    </span>
  )
}
