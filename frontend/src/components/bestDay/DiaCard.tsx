import { motion, useReducedMotion } from 'motion/react'
import { CircleCheck, CircleX, Star, TriangleAlert } from 'lucide-react'
import type { DiaEvaluado, Recomendacion, Unidad } from '../../types'
import { estadoIlustracion, type EstadoIlustracion } from '../../lib/estadoDia'
import { diaCortoDe, diaLargoDe, numeroDia } from '../../lib/format'
import { aUnidad, simboloUnidad } from '../../lib/temperatura'
import { useUnidad } from '../../hooks/useUnidad'
import { BotonTip } from '../ui/Tooltip'
import { IlustracionDia } from './IlustracionDia'
import { ScoreRing } from './ScoreRing'

const iconos = { conviene: CircleCheck, con_precaucion: TriangleAlert, no_conviene: CircleX }

const fmtGrados = (v: number, u: Unidad) => `${Math.round(aUnidad(v, u) * 10) / 10} ${simboloUnidad(u)}`

function descripcionEstado(estado: EstadoIlustracion | null, lluviaPct: number): string {
  if (estado === 'soleado') return 'Día despejado'
  if (estado === 'lluvia') return `Lluvia ${Math.round(lluviaPct)}%`
  if (estado === 'frio') return 'Hace frío, sal abrigado'
  return ''
}

function Etiqueta({
  dia: d,
  estado,
  retraso,
}: {
  dia: DiaEvaluado
  estado: EstadoIlustracion | null
  retraso: number
}) {
  const reducido = useReducedMotion()
  const unidad = useUnidad()
  const Icon = iconos[d.recomendacion as Recomendacion]
  const resumen = descripcionEstado(estado, d.probabilidadLluvia)
  const rango = `${fmtGrados(d.temperaturaMin, unidad)} – ${fmtGrados(d.temperaturaMax, unidad)}`

  const tip = (
    <span className="tip-dia">
      {estado && <IlustracionDia estado={estado} className="ilu--tip" />}
      <span className="tip-dia__texto">
        <strong className="tip-dia__grados">{resumen ? `${rango} · ${resumen}` : rango}</strong>
        <span className="tip-dia__desc">{d.motivo}</span>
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
        limite="#panel-dias"
        retardoMs={120}
        burbujaClassName="tip__burbuja--dia"
        className={`badge badge--${d.recomendacion} badge--tip`}
        aria-label={`${d.etiqueta}. ${rango}. ${d.motivo}`}
      >
        <Icon size={14} aria-hidden="true" /> {d.etiqueta}
      </BotonTip>
    </motion.div>
  )
}

interface Props {
  dia: DiaEvaluado
  /** Posición en la lista: escalona la aparición cuando hay varios días. */
  indice: number
  esMejor: boolean
}

export function DiaCard({ dia: d, indice: i, esMejor }: Props) {
  const reducido = useReducedMotion()
  const estado = estadoIlustracion(d)

  // Secuencia: tarjeta -> badge (+0.2 s).
  const retrasoBadge = i * 0.06 + 0.2

  return (
    <motion.li
      initial={reducido ? false : { opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, delay: reducido ? 0 : i * 0.05 }}
    >
      <article className={`card card--hover day day--${d.recomendacion}`} aria-label={`${diaLargoDe(d.fecha)}: ${d.puntaje} de 100, ${d.etiqueta}`}>
        <header className="day__head">
          <div>
            <p className="day__name">{i === 0 ? 'Hoy' : diaCortoDe(d.fecha)}</p>
            <p className="day__num">{numeroDia(d.fecha)}</p>
          </div>
          {esMejor && (
            <span className="badge badge--mejor"><Star size={14} aria-hidden="true" /> Mejor día</span>
          )}
        </header>
        <ScoreRing puntaje={d.puntaje} recomendacion={d.recomendacion} />
        <Etiqueta dia={d} estado={estado} retraso={retrasoBadge} />
        <p className="day__reason">{d.motivo}</p>
      </article>
    </motion.li>
  )
}
