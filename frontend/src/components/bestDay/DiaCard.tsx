import { useState } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import { CircleCheck, CircleX, Info, Snowflake, Star, TriangleAlert } from 'lucide-react'
import type { ActividadId, Alerta, DiaEvaluado, Recomendacion, Unidad } from '../../types'
import { esDiaOptimo, estadoIlustracion, type EstadoIlustracion } from '../../lib/estadoDia'
import { diaCortoDe, diaLargoDe, numeroDia } from '../../lib/format'
import { aUnidad, simboloUnidad } from '../../lib/temperatura'
import { useUnidad } from '../../hooks/useUnidad'
import { BotonTip } from '../ui/Tooltip'
import { AlertaModal } from '../alerts/AlertaModal'
import { FotoEstadoDia, IndicadorOptimo, type ClimaFoto, type NivelFoto } from './IlustracionDia'
import { ScoreRing } from './ScoreRing'

const iconos = { conviene: CircleCheck, con_precaucion: TriangleAlert, no_conviene: CircleX }

const fmtGrados = (v: number, u: Unidad) => `${Math.round(aUnidad(v, u) * 10) / 10} ${simboloUnidad(u)}`

interface SenalesClima {
  viento: boolean
  uvAlto: boolean
  esInvernal: boolean
  clima: ClimaFoto
  nivel: NivelFoto
}

const CLIMA_POR_CATEGORIA_ALERTA: Record<string, ClimaFoto> = {
  invierno: 'frio',
  inundacion: 'lluvia',
  tormenta: 'lluvia',
  calor: 'calor',
  viento: 'viento',
  costa: 'viento',
}

function evaluarSenales(d: DiaEvaluado, estado: EstadoIlustracion | null): SenalesClima {
  const motivo = d.motivo.toLowerCase()
  const viento = motivo.includes('viento')
  const uvAlto = motivo.includes('uv')
  const bajoCeroConPrecip = d.temperaturaMax <= 2 && d.probabilidadLluvia > d.limiteLluvia
  const esInvernal =
    d.alertaCategoria === 'invierno' ||
    bajoCeroConPrecip ||
    estado === 'frio' ||
    d.temperaturaMin < d.limiteTemperaturaMin

  let clima: ClimaFoto = 'normal'
  if (d.alertaCategoria === 'invierno' || bajoCeroConPrecip) {
    clima = 'frio'
  } else if (estado === 'lluvia' || d.probabilidadLluvia > d.limiteLluvia) {
    clima = 'lluvia'
  } else if (estado === 'calor' || d.temperaturaMax > d.limiteTemperaturaMax || uvAlto) {
    clima = 'calor'
  } else if (estado === 'frio' || d.temperaturaMin < d.limiteTemperaturaMin) {
    clima = 'frio'
  } else if (viento) {
    clima = 'viento'
  } else if (d.hayAlerta) {
    clima = (d.alertaCategoria && CLIMA_POR_CATEGORIA_ALERTA[d.alertaCategoria]) || (d.codigoClima >= 51 ? 'lluvia' : 'normal')
  }

  let nivel: NivelFoto = 'normal'
  if (clima === 'frio') {
    nivel = 'frio'
  } else if (d.hayAlerta || d.recomendacion === 'no_conviene') {
    nivel = 'peligro'
  } else if (uvAlto && estado !== 'lluvia') {
    nivel = 'uv'
  } else if (d.recomendacion === 'con_precaucion' || clima !== 'normal') {
    nivel = 'precaucion'
  }

  return { viento, uvAlto, esInvernal, clima, nivel }
}

function descripcionEstado(d: DiaEvaluado, estado: EstadoIlustracion | null, senales: SenalesClima): string {
  if (senales.clima === 'frio' && (d.alertaCategoria === 'invierno' || (d.temperaturaMax <= 2 && d.probabilidadLluvia > d.limiteLluvia))) {
    return d.probabilidadLluvia > d.limiteLluvia
      ? `Clima invernal · ${Math.round(d.probabilidadLluvia)}%`
      : 'Clima invernal'
  }
  if (estado === 'soleado' && !senales.viento && !senales.uvAlto) return 'Día despejado'
  if (estado === 'lluvia') return `Lluvia ${Math.round(d.probabilidadLluvia)}%`
  if (estado === 'calor') return senales.uvAlto ? 'Calor intenso · UV alto' : 'Calor intenso'
  if (estado === 'frio') return 'Hace frío, sal abrigado'
  if (senales.viento) return 'Viento fuerte'
  if (senales.uvAlto) return 'Índice UV alto'
  if (d.hayAlerta) return 'Alerta meteorológica'
  return ''
}

const ACCIONES_ALERTA: Record<ActividadId, string> = {
  correr: 'evita correr al aire libre y entrena en interior.',
  moto: 'evita salir en moto por riesgo en la vía.',
  picnic: 'suspende el picnic al aire libre y busca refugio.',
  viaje: 'aplaza el viaje por carretera si no es urgente.',
  ciclismo: 'no salgas a rodar hasta que cese el aviso.',
  playa: 'aléjate de la costa y no ingreses al mar.',
  senderismo: 'evita senderos de montaña por riesgo climático.',
}

function extraerNombreAlerta(d: DiaEvaluado): string | null {
  if (d.alertaEvento?.trim()) return d.alertaEvento.trim()
  const match = d.motivo.match(/Alerta vigente:\s*([^.]+)/i)
  return match ? match[1].trim() : null
}

const MENSAJES_LLUVIA: Record<ActividadId, string> = {
  correr: 'Lleva chaqueta impermeable y gorra, o entrena bajo techo.',
  moto: 'Usa traje impermeable completo, botas y reduce la velocidad en vía húmeda.',
  picnic: 'Lleva impermeable o carpa y ten un plan bajo techo por la lluvia.',
  viaje: 'Lleva paraguas e impermeable y maneja con precaución por la lluvia.',
  ciclismo: 'Usa chaqueta impermeable, luces encendidas y frena con anticipación.',
  playa: 'Hay lluvia prevista: evita meterte al mar si hay tormenta y lleva impermeable.',
  senderismo: 'Lleva capa impermeable, botas con buen agarre y protege tu mochila.',
}

const MENSAJES_CALOR: Record<ActividadId, (maxG: string) => string> = {
  correr: (g) => `Con ${g}, corre temprano o al atardecer, lleva gorra e hidrátate bien.`,
  moto: (g) => `Con ${g}, usa chaqueta ventilada, toma agua en cada parada y evita el sol directo.`,
  picnic: (g) => `Con ${g}, busca sombra, lleva bastante agua fría y usa bloqueador solar.`,
  viaje: (g) => `Con ${g}, hidrátate en el camino, usa bloqueador y evita caminar bajo sol fuerte.`,
  ciclismo: (g) => `Con ${g}, sal en horas frescas, lleva doble caramañola de agua y protector solar.`,
  playa: (g) => `Con ${g}, usa bloqueador frecuente, sombrilla y toma abundante agua fresca.`,
  senderismo: (g) => `Con ${g}, empieza temprano, busca tramos con sombra y lleva agua suficiente.`,
}

const MENSAJES_FRIO: Record<ActividadId, (minG: string, viento: boolean) => string> = {
  correr: (g, viento) =>
    viento
      ? `Con mínima de ${g} y viento, usa cortaviento, primera capa térmica y calienta bien antes de correr.`
      : `Con mínima de ${g}, sal con capas térmicas ligeras y guantes; entrarás en calor rápido.`,
  moto: (g, viento) =>
    viento
      ? `Con mínima de ${g} y viento, usa chaqueta térmica cortaviento, guantes gruesos y protección de cuello.`
      : `Con mínima de ${g}, abrígate con chaqueta cortaviento, guantes y protección en el cuello.`,
  picnic: (g, viento) =>
    viento
      ? `Con mínima de ${g} y viento, lleva abrigo térmico, manta gruesa y cortaviento.`
      : `Con mínima de ${g}, lleva abrigo cómodo, bufanda y bebidas calientes para disfrutar.`,
  viaje: (g, viento) =>
    viento
      ? `Con mínima de ${g} y viento, lleva abrigo térmico, bufanda y cortaviento en las paradas.`
      : `Con mínima de ${g}, sal abrigado con chaqueta, gorro y guantes para disfrutar el recorrido.`,
  ciclismo: (g, viento) =>
    viento
      ? `Con mínima de ${g} y viento, usa maillot térmico, guantes largos y chaleco cortaviento.`
      : `Con mínima de ${g}, sal con capas térmicas y guantes para evitar enfriarte con el aire.`,
  playa: (g, viento) =>
    viento
      ? `Con mínima de ${g} y viento en la costa, lleva buzo y cortaviento para la brisa.`
      : `Temperatura fresca (${g}) para la playa: lleva abrigo ligero si planeas quedarte tarde.`,
  senderismo: (g, viento) =>
    viento
      ? `Con mínima de ${g} y viento, usa tres capas, gorro y cortaviento para zonas expuestas.`
      : `Con mínima de ${g}, lleva chaqueta térmica ligera y gorro para los tramos de sombra.`,
}

const MENSAJES_VIENTO: Record<ActividadId, string> = {
  correr: 'Viento fuerte: usa cortaviento y elige rutas protegidas o con menos ráfagas.',
  moto: 'Viento lateral fuerte: sujeta firme el manillar y reduce la velocidad al adelantar.',
  picnic: 'Ráfagas de viento: asegura manteles y platos en un punto resguardado.',
  viaje: 'Viento fuerte en ruta: extrema precaución al volante, sobre todo con vehículos altos.',
  ciclismo: 'Viento fuerte: baja el ritmo, evita zonas expuestas y sujeta firme el manillar.',
  playa: 'Viento y oleaje fuerte: asegura la sombrilla y respeta las banderas en el mar.',
  senderismo: 'Viento fuerte en altura: lleva cortaviento y evita crestas o filos expuestos.',
}

const MENSAJES_UV: Record<ActividadId, string> = {
  correr: 'Índice UV alto: usa protector solar, gorra y corre fuera del mediodía.',
  moto: 'Índice UV alto: protege brazos, cuello y usa visor con filtro UV.',
  picnic: 'Índice UV alto: ubica el picnic bajo sombra y reaplica bloqueador solar.',
  viaje: 'Índice UV alto: usa gafas de sol y protector solar en paradas al aire libre.',
  ciclismo: 'Índice UV alto: aplica bloqueador en brazos y cara y usa gafas con filtro UV.',
  playa: 'Índice UV alto: usa bloqueador FPS 50+, sombrilla y evita sol directo al mediodía.',
  senderismo: 'Índice UV alto: lleva sombrero, manga larga transpirable y protector solar.',
}

const MENSAJES_SOLEADO: Record<ActividadId, string> = {
  correr: 'Cielo despejado: usa protector solar, gafas deportivas e hidrátate.',
  moto: 'Cielo despejado: usa visor polarizado o gafas, bloqueador e hidrátate.',
  picnic: 'Día despejado ideal para hacer picnic: lleva gafas de sol, bloqueador y agua.',
  viaje: 'Día despejado ideal para salir de viaje: lleva gafas de sol y protector solar.',
  ciclismo: 'Cielo despejado para salir en bicicleta: usa gafas con filtro UV e hidrátate.',
  playa: 'Día soleado ideal para ir a la playa: lleva gafas de sol, sombrilla y bloqueador.',
  senderismo: 'Cielo despejado para hacer senderismo: usa gorra, gafas y protector solar.',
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

function textoRecomendacion(
  d: DiaEvaluado,
  estado: EstadoIlustracion | null,
  actividad: ActividadId,
  unidad: Unidad,
  senales: SenalesClima,
): string {
  if (d.hayAlerta) {
    const nombre = extraerNombreAlerta(d)
    const prefijo = nombre ? `Alerta vigente (${nombre})` : 'Alerta vigente'
    return `${prefijo}: ${ACCIONES_ALERTA[actividad]}`
  }
  if (estado === 'lluvia') return MENSAJES_LLUVIA[actividad]

  const maxG = fmtGrados(d.temperaturaMax, unidad)
  const minG = fmtGrados(d.temperaturaMin, unidad)
  if (estado === 'calor') return MENSAJES_CALOR[actividad](maxG)
  if (estado === 'frio') return MENSAJES_FRIO[actividad](minG, senales.viento)
  if (senales.viento) return MENSAJES_VIENTO[actividad]
  if (senales.uvAlto) return MENSAJES_UV[actividad]
  if (estado === 'soleado') return MENSAJES_SOLEADO[actividad]

  const nombre = NOMBRE_ACTIVIDAD[actividad]
  if (d.recomendacion === 'no_conviene') return `Con ${minG} – ${maxG}, condiciones poco favorables para ${nombre}; conviene posponer.`
  if (d.recomendacion === 'con_precaucion') return `Con ${minG} – ${maxG}, toma precauciones antes de ${nombre}.`
  return `Condiciones favorables (${minG} – ${maxG}) para ${nombre}.`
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
  const senales = evaluarSenales(d, estado)
  const resumen = descripcionEstado(d, estado, senales)
  const rango = `${fmtGrados(d.temperaturaMin, unidad)} – ${fmtGrados(d.temperaturaMax, unidad)}`
  const recomendacion = textoRecomendacion(d, estado, actividad, unidad, senales)

  const tip = (
    <span className="tip-dia">
      <FotoEstadoDia actividad={actividad} clima={senales.clima} nivel={senales.nivel} />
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

function alertaDeDia(d: DiaEvaluado): Alerta | null {
  if (!d.hayAlerta) return null
  const evento = extraerNombreAlerta(d) ?? 'Alerta meteorológica'
  return {
    evento,
    eventoOriginal: d.alertaEventoOriginal ?? null,
    tipo: d.alertaTipo ?? undefined,
    severidad: d.alertaSeveridad?.trim() || 'Vigente',
    urgencia: d.alertaUrgencia ?? undefined,
    certeza: d.alertaCerteza ?? undefined,
    titular: d.motivo,
    titularOriginal: d.alertaTitularOriginal ?? null,
    zona: d.alertaZona?.trim() || '',
    inicio: d.alertaInicio ?? null,
    expira: d.alertaExpira?.trim() || '',
    zonaHorariaNws: d.alertaZonaHorariaNws ?? null,
    fuente: 'NWS',
    categoria: d.alertaCategoria ?? undefined,
    descripcion: d.alertaDescripcion ?? null,
    descripcionOriginal: d.alertaDescripcionOriginal ?? null,
    recomendacion: d.alertaRecomendacion ?? null,
    instruccionOriginal: d.alertaInstruccionOriginal ?? null,
    traduccionAutomatica: d.alertaTraduccionAutomatica,
    traduccionFallida: d.alertaTraduccionFallida,
  }
}

export function DiaCard({ dia: d, actividad, indice: i, esMejor }: Props) {
  const reducido = useReducedMotion()
  const [hoverTarjeta, setHoverTarjeta] = useState(false)
  const [verAlerta, setVerAlerta] = useState(false)
  const estado = estadoIlustracion(d)
  const optimo = esDiaOptimo(d)
  const alertaDia = alertaDeDia(d)
  const esAlertaInvernal = alertaDia !== null && (d.alertaCategoria === 'invierno' || (d.temperaturaMax <= 2 && d.probabilidadLluvia > d.limiteLluvia))
  const IconoAlertaBtn = esAlertaInvernal ? Snowflake : Info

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
          if (e.pointerType === 'mouse' && !verAlerta) setHoverTarjeta(true)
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
          {alertaDia && (
            <button
              type="button"
              className={`day__alerta-btn${esAlertaInvernal ? ' day__alerta-btn--frio' : ''}`}
              aria-label={`Ver información de la alerta: ${alertaDia.evento}`}
              onClick={() => {
                setHoverTarjeta(false)
                setVerAlerta(true)
              }}
            >
              <IconoAlertaBtn size={15} aria-hidden="true" />
              <span>Info alerta</span>
            </button>
          )}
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
      <AlertaModal alerta={verAlerta ? alertaDia : null} onCerrar={() => setVerAlerta(false)} />
    </motion.li>
  )
}
