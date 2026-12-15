import { Check, CircleX, Snowflake, Sun, TriangleAlert } from 'lucide-react'
import { motion, useReducedMotion } from 'motion/react'
import type { ActividadId } from '../../types'
import calorFoto from '../../assets/calor-extremo.webp'
import frioFoto from '../../assets/frio-abrigado.webp'
import correrFoto from '../../assets/actividad-correr.webp'
import motoFoto from '../../assets/actividad-moto.webp'
import picnicFoto from '../../assets/actividad-picnic.webp'
import viajeFoto from '../../assets/actividad-viaje.webp'
import ciclismoFoto from '../../assets/actividad-ciclismo.webp'
import playaFoto from '../../assets/actividad-playa.webp'
import senderismoFoto from '../../assets/actividad-senderismo.webp'
import correrLluviaFoto from '../../assets/actividad-correr-precaucion.webp'
import motoLluviaFoto from '../../assets/actividad-moto-precaucion.webp'
import picnicLluviaFoto from '../../assets/actividad-picnic-precaucion.webp'
import viajeLluviaFoto from '../../assets/actividad-viaje-precaucion.webp'
import ciclismoLluviaFoto from '../../assets/actividad-ciclismo-precaucion.webp'
import playaVientoFoto from '../../assets/actividad-playa-precaucion.webp'
import senderismoLluviaFoto from '../../assets/actividad-senderismo-precaucion.webp'
import correrCalorFoto from '../../assets/actividad-correr-calor.webp'
import motoCalorFoto from '../../assets/actividad-moto-calor.webp'
import picnicCalorFoto from '../../assets/actividad-picnic-calor.webp'
import viajeCalorFoto from '../../assets/actividad-viaje-calor.webp'
import correrFrioFoto from '../../assets/actividad-correr-frio.webp'
import motoFrioFoto from '../../assets/actividad-moto-frio.webp'
import './ilustraciones.css'

export type NivelFoto = 'normal' | 'precaucion' | 'peligro' | 'frio' | 'uv'
export type ClimaFoto = 'normal' | 'lluvia' | 'calor' | 'frio' | 'viento'

interface FotoConfig {
  foto: string
  alt: string
}

/** Foto de la actividad en condiciones normales. */
const FOTOS_NORMAL: Record<ActividadId, FotoConfig> = {
  correr: { foto: correrFoto, alt: 'Persona corriendo al aire libre' },
  moto: { foto: motoFoto, alt: 'Motociclista en carretera' },
  picnic: { foto: picnicFoto, alt: 'Picnic al aire libre sobre el césped' },
  viaje: { foto: viajeFoto, alt: 'Viaje por carretera panorámica' },
  ciclismo: { foto: ciclismoFoto, alt: 'Ciclista en ruta al aire libre' },
  playa: { foto: playaFoto, alt: 'Playa soleada con agua turquesa' },
  senderismo: { foto: senderismoFoto, alt: 'Persona haciendo senderismo en montaña' },
}

const FOTO_CALOR_GENERAL: FotoConfig = {
  foto: calorFoto,
  alt: 'Persona hidratándose con agua fría bajo calor intenso',
}

const FOTO_FRIO_GENERAL: FotoConfig = {
  foto: frioFoto,
  alt: 'Persona bien abrigada con gorro, bufanda y guantes en día frío',
}

const FOTOS_POR_CLIMA: Record<Exclude<ClimaFoto, 'normal'>, Partial<Record<ActividadId, FotoConfig>>> = {
  lluvia: {
    correr: { foto: correrLluviaFoto, alt: 'Corredor con cortaviento impermeable bajo lluvia' },
    moto: { foto: motoLluviaFoto, alt: 'Motociclista con impermeable en vía húmeda' },
    picnic: { foto: picnicLluviaFoto, alt: 'Picnic resguardado bajo techo por la lluvia' },
    viaje: { foto: viajeLluviaFoto, alt: 'Vehículo en carretera mojada con luces y limpiabrisas' },
    ciclismo: { foto: ciclismoLluviaFoto, alt: 'Ciclista con impermeable y luz en vía mojada' },
    playa: { foto: playaVientoFoto, alt: 'Playa con oleaje alto y bandera de precaución' },
    senderismo: { foto: senderismoLluviaFoto, alt: 'Senderista con impermeable en montaña nublada' },
  },
  calor: {
    correr: { foto: correrCalorFoto, alt: 'Corredor hidratándose bajo sol fuerte' },
    moto: { foto: motoCalorFoto, alt: 'Motociclista con chaqueta ventilada hidratándose en el sol' },
    picnic: { foto: picnicCalorFoto, alt: 'Picnic bajo sombra con bebidas frías y fruta' },
    viaje: { foto: viajeCalorFoto, alt: 'Vehículo viajando bajo sol intenso en carretera' },
    ciclismo: FOTO_CALOR_GENERAL,
    playa: FOTO_CALOR_GENERAL,
    senderismo: FOTO_CALOR_GENERAL,
  },
  frio: {
    correr: { foto: correrFrioFoto, alt: 'Corredor con chaqueta térmica, gorro y guantes en mañana fría' },
    moto: { foto: motoFrioFoto, alt: 'Motociclista con chaqueta térmica y guantes en montaña fría' },
    picnic: FOTO_FRIO_GENERAL,
    viaje: FOTO_FRIO_GENERAL,
    ciclismo: FOTO_FRIO_GENERAL,
    playa: FOTO_FRIO_GENERAL,
    senderismo: FOTO_FRIO_GENERAL,
  },
  viento: {
    playa: { foto: playaVientoFoto, alt: 'Playa con bandera de precaución por viento y oleaje fuerte' },
  },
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
  const config = clima === 'normal' ? FOTOS_NORMAL[actividad] : (FOTOS_POR_CLIMA[clima][actividad] ?? FOTOS_NORMAL[actividad])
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
