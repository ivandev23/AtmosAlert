import { useState } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import { CircleCheck, CircleX, Star, TriangleAlert } from 'lucide-react'
import type { ActividadId, DiaEvaluado, Recomendacion, Unidad } from '../../types'
import { esDiaOptimo, estadoIlustracion, type EstadoIlustracion } from '../../lib/estadoDia'
import { diaCortoDe, diaLargoDe, numeroDia } from '../../lib/format'
import { aUnidad, simboloUnidad } from '../../lib/temperatura'
import { useUnidad } from '../../hooks/useUnidad'
import { BotonTip } from '../ui/Tooltip'
import { FotoEstadoDia, IndicadorOptimo } from './IlustracionDia'
import { ScoreRing } from './ScoreRing'

const iconos = { conviene: CircleCheck, con_precaucion: TriangleAlert, no_conviene: CircleX }

const fmtGrados = (v: number, u: Unidad) => `${Math.round(aUnidad(v, u) * 10) / 10} ${simboloUnidad(u)}`

function descripcionEstado(estado: EstadoIlustracion | null, lluviaPct: number): string {
  if (estado === 'soleado') return 'Día despejado'
  if (estado === 'lluvia') return `Lluvia ${Math.round(lluviaPct)}%`
  if (estado === 'calor') return 'Calor intenso'
  if (estado === 'frio') return 'Hace frío, sal abrigado'
  return ''
}

const NOMBRE_ACTIVIDAD: Record<ActividadId, string> = {
  correr: 'correr',
  moto: 'andar en moto',
  picnic: 'hacer picnic',
  viaje: 'viajar',
  ciclismo: 'salir en bicicleta',
  playa: 'ir a la playa',
  senderismo: 'hacer senderismo',
}

function textoRecomendacion(d: DiaEvaluado, estado: EstadoIlustracion | null, actividad: ActividadId): string {
  const viento = d.motivo.toLowerCase().includes('viento')

  if (estado === 'lluvia') {
    const porActividad: Record<ActividadId, string> = {
      correr: 'Lleva chaqueta impermeable y gorra, o entrena bajo techo.',
      moto: 'Usa traje impermeable completo, botas y reduce la velocidad en vía húmeda.',
      picnic: 'Lleva impermeable o carpa y ten un plan bajo techo por la lluvia.',
      viaje: 'Lleva paraguas e impermeable y maneja con precaución por la lluvia.',
      ciclismo: 'Usa chaqueta impermeable, luces encendidas y frena con anticipación.',
      playa: 'Hay lluvia prevista: evita meterte al mar si hay tormenta y lleva impermeable.',
      senderismo: 'Lleva capa impermeable, botas con buen agarre y protege tu mochila.',
    }
    return porActividad[actividad]
  }

  if (estado === 'calor') {
    const porActividad: Record<ActividadId, string> = {
      correr: 'Corre temprano o al atardecer, lleva gorra e hidrátate bien.',
      moto: 'Usa chaqueta ventilada, toma agua en cada parada y evita el sol directo.',
      picnic: 'Busca sombra, lleva bastante agua fría y usa bloqueador solar.',
      viaje: 'Hidrátate en el camino, usa bloqueador y evita caminar bajo sol fuerte.',
      ciclismo: 'Sal en horas frescas, lleva doble caramañola de agua y usa protector solar.',
      playa: 'Usa bloqueador frecuente, sombrilla y toma abundante agua fresca.',
      senderismo: 'Empieza temprano, busca tramos con sombra y lleva agua suficiente.',
    }
    return porActividad[actividad]
  }

  if (estado === 'frio') {
    if (actividad === 'moto') {
      return viento
        ? 'Usa chaqueta térmica cortaviento, guantes gruesos y protección de cuello.'
        : 'Abrígate con chaqueta cortaviento, guantes y protección en el cuello.'
    }
    if (actividad === 'correr') {
      return viento
        ? 'Usa cortaviento, primera capa térmica y calienta bien antes de correr.'
        : 'Sal con capas térmicas ligeras y guantes; entrarás en calor rápido.'
    }
    if (actividad === 'picnic') {
      return viento
        ? 'Lleva abrigo térmico, manta gruesa y cortaviento para estar cómodo.'
        : 'Lleva abrigo cómodo, bufanda y bebidas calientes para disfrutar.'
    }
    if (actividad === 'ciclismo') {
      return viento
        ? 'Usa maillot térmico, guantes largos y chaleco cortaviento en los descensos.'
        : 'Sal abrigado con capas térmicas y guantes para evitar enfriarte con el aire.'
    }
    if (actividad === 'playa') {
      return viento
        ? 'Hace frío y viento en la costa: lleva buzo y cortaviento para la brisa.'
        : 'Temperatura fresca para la playa: lleva abrigo ligero si planeas quedarte tarde.'
    }
    if (actividad === 'senderismo') {
      return viento
        ? 'Usa tres capas, gorro y cortaviento para las zonas altas y expuestas.'
        : 'Lleva chaqueta térmica ligera y gorro para los tramos de sombra.'
    }
    return viento
      ? 'Lleva abrigo térmico, bufanda y cortaviento: hace frío y hay viento.'
      : 'Sal abrigado con chaqueta, gorro y guantes para disfrutar el recorrido.'
  }

  if (estado === 'soleado') {
    const porActividad: Record<ActividadId, string> = {
      correr: 'Cielo despejado: usa protector solar, gafas deportivas e hidrátate.',
      moto: 'Cielo despejado: usa visor polarizado o gafas, bloqueador e hidrátate.',
      picnic: 'Día despejado ideal: lleva gafas de sol, bloqueador y agua.',
      viaje: 'Día despejado ideal para salir: lleva gafas de sol y protector solar.',
      ciclismo: 'Cielo despejado: usa gafas con filtro UV, bloqueador y mantente hidratado.',
      playa: 'Día soleado ideal para la playa: lleva gafas de sol, sombrilla y bloqueador.',
      senderismo: 'Cielo despejado para caminar: usa gorra, gafas y protector solar.',
    }
    return porActividad[actividad]
  }

  const nombre = NOMBRE_ACTIVIDAD[actividad]
  if (d.hayAlerta) return `Alerta vigente: evita ${nombre} al aire libre y revisa los avisos.`
  if (d.recomendacion === 'no_conviene') return `Condiciones poco favorables para ${nombre}; conviene posponer.`
  if (d.recomendacion === 'con_precaucion') return `Condiciones variables para ${nombre}: toma precauciones antes de salir.`
  return `Condiciones favorables y estables para ${nombre}.`
}

function Etiqueta({
  dia: d,
  actividad,
  estado,
  retraso,
  forzadoVisible,
  onCerrar,
}: {
  dia: DiaEvaluado
  actividad: ActividadId
  estado: EstadoIlustracion | null
  retraso: number
  forzadoVisible: boolean
  onCerrar: () => void
}) {
  const reducido = useReducedMotion()
  const unidad = useUnidad()
  const Icon = iconos[d.recomendacion as Recomendacion]
  const resumen = descripcionEstado(estado, d.probabilidadLluvia)
  const rango = `${fmtGrados(d.temperaturaMin, unidad)} – ${fmtGrados(d.temperaturaMax, unidad)}`
  const recomendacion = textoRecomendacion(d, estado, actividad)

  const mostrarFoto = estado !== null || (!d.hayAlerta && d.recomendacion !== 'no_conviene')

  const tip = (
    <span className="tip-dia">
      {mostrarFoto && <FotoEstadoDia estado={estado} actividad={actividad} />}
      <span className="tip-dia__texto">
        <strong className="tip-dia__grados">{resumen ? `${rango} · ${resumen}` : rango}</strong>
        <span className="tip-dia__desc">{recomendacion}</span>
      </span>
    </span>
  )

  return (
    <motion.div
      initial={reducido ? false : { opacity: 0, scale: 0.92, y: 6 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      transition={{ duration: 0.3, delay: reducido ? 0 : retraso, ease: 'easeOut' }}
    >
      <BotonTip
        tip={tip}
        lado="top"
        limite=".mejor-home"
        retardoMs={0}
        forzadoVisible={forzadoVisible}
        onCerrar={onCerrar}
        burbujaClassName="tip__burbuja--dia"
        className={`badge badge--${d.recomendacion} badge--tip`}
        aria-label={`${d.etiqueta}. ${rango}. ${recomendacion}`}
      >
        <Icon size={14} aria-hidden="true" /> {d.etiqueta}
      </BotonTip>
    </motion.div>
  )
}

interface Props {
  dia: DiaEvaluado
  actividad: ActividadId
  /** Posición en la lista: escalona la aparición cuando hay varios días. */
  indice: number
  esMejor: boolean
}

export function DiaCard({ dia: d, actividad, indice: i, esMejor }: Props) {
  const reducido = useReducedMotion()
  const [hoverTarjeta, setHoverTarjeta] = useState(false)
  const estado = estadoIlustracion(d)
  const optimo = esDiaOptimo(d)

  // Secuencia: tarjeta -> badge (+0.2 s) -> indicador óptimo (+0.15 s después del badge).
  const retrasoBadge = i * 0.06 + 0.2
  const retrasoImagen = retrasoBadge + 0.15

  return (
    <motion.li
      initial={reducido ? false : { opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, delay: reducido ? 0 : i * 0.05 }}
    >
      <article
        className={`card card--hover day day--${d.recomendacion}`}
        aria-label={`${diaLargoDe(d.fecha)}: ${d.puntaje} de 100, ${d.etiqueta}`}
        onPointerEnter={(e) => {
          if (e.pointerType === 'mouse') setHoverTarjeta(true)
        }}
        onPointerLeave={(e) => {
          if (e.pointerType === 'mouse') setHoverTarjeta(false)
        }}
      >
        <header className="day__head">
          <div>
            <p className="day__name">{i === 0 ? 'Hoy' : diaCortoDe(d.fecha)}</p>
            <p className="day__num">{numeroDia(d.fecha)}</p>
          </div>
          {esMejor && (
            <span className="badge badge--mejor"><Star size={14} aria-hidden="true" /> Mejor día</span>
          )}
        </header>
        <div className="day__visual">
          <ScoreRing puntaje={d.puntaje} recomendacion={d.recomendacion} />
          {optimo && <IndicadorOptimo retraso={retrasoImagen} />}
        </div>
        <Etiqueta
          dia={d}
          actividad={actividad}
          estado={estado}
          retraso={retrasoBadge}
          forzadoVisible={hoverTarjeta}
          onCerrar={() => setHoverTarjeta(false)}
        />
        <p className="day__reason">{d.motivo}</p>
      </article>
    </motion.li>
  )
}
