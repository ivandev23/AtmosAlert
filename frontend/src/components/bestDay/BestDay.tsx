import { useRef } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { CircleCheck, CircleX, Star, TriangleAlert } from 'lucide-react'
import type { ActividadId, Recomendacion, RespuestaMejorDia, Ubicacion } from '../../types'
import type { Estado } from '../../hooks/useFetch'
import { ACTIVIDADES } from '../../lib/cities'
import { diaCortoDe, diaLargoDe, numeroDia } from '../../lib/format'
import { Reveal } from '../ui/Reveal'
import { Skeleton } from '../ui/Skeleton'
import { ErrorCard } from '../ui/ErrorCard'
import { ScoreRing } from './ScoreRing'

const iconos = { conviene: CircleCheck, con_precaucion: TriangleAlert, no_conviene: CircleX }

function Etiqueta({ rec, texto }: { rec: Recomendacion; texto: string }) {
  const Icon = iconos[rec]
  return (
    <span className={`badge badge--${rec}`}>
      <Icon size={14} aria-hidden="true" /> {texto}
    </span>
  )
}

interface Props {
  ubicacion: Ubicacion
  actividad: ActividadId
  onActividad: (a: ActividadId) => void
  estado: Estado<RespuestaMejorDia>
  onRetry: () => void
}

export function BestDay({ ubicacion, actividad, onActividad, estado, onRetry }: Props) {
  const reducido = useReducedMotion()
  const tabs = useRef<(HTMLButtonElement | null)[]>([])

  // Flechas izquierda/derecha entre pestañas (patrón WAI-ARIA).
  const teclas = (e: React.KeyboardEvent, i: number) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return
    e.preventDefault()
    const n = (i + (e.key === 'ArrowRight' ? 1 : -1) + ACTIVIDADES.length) % ACTIVIDADES.length
    onActividad(ACTIVIDADES[n].id)
    tabs.current[n]?.focus()
  }

  return (
    <section className="best" id="mejor-dia" aria-labelledby="best-title">
      <Reveal>
        <h2 id="best-title" className="section-title">Mejor día para ir</h2>
        <p className="muted best__sub">Próximos 7 días en {ubicacion.nombre}, según tu actividad.</p>

        <div className="tabs" role="tablist" aria-label="Actividad">
          {ACTIVIDADES.map((a, i) => (
            <button
              key={a.id}
              ref={(el) => { tabs.current[i] = el }}
              type="button"
              role="tab"
              id={`tab-${a.id}`}
              aria-selected={a.id === actividad}
              aria-controls="panel-dias"
              tabIndex={a.id === actividad ? 0 : -1}
              className="tab"
              onClick={() => onActividad(a.id)}
              onKeyDown={(e) => teclas(e, i)}
            >
              {a.label}
            </button>
          ))}
        </div>
      </Reveal>

      <div id="panel-dias" role="tabpanel" aria-labelledby={`tab-${actividad}`}>
        {estado.status === 'loading' && (
          <ul className="days" aria-label="Cargando días">
            {Array.from({ length: 7 }, (_, i) => <li key={i}><Skeleton className="skeleton--day" /></li>)}
          </ul>
        )}

        {estado.status === 'error' && (
          <ErrorCard titulo="No se pudo calcular el mejor día" mensaje={estado.message} onRetry={onRetry} />
        )}

        {estado.status === 'ready' && (
          <>
            {estado.data.estadoAlertas === 'no_disponible' && (
              <p className="note note--warn" role="alert">
                <TriangleAlert size={18} aria-hidden="true" />
                No se pudieron consultar las alertas: estos puntajes no las incluyen.
              </p>
            )}
            {estado.data.estadoAlertas === 'sin_cobertura' && (
              <p className="note">Sin cobertura de alertas oficiales para este lugar: los puntajes solo usan el pronóstico.</p>
            )}
            {estado.data.mejorFecha === null && estado.data.estadoAlertas !== 'no_disponible' && (
              <p className="note note--bad">Ningún día de la semana conviene para esta actividad.</p>
            )}

            <AnimatePresence mode="wait">
              <motion.ul
                key={`${ubicacion.id}:${actividad}`}
                className="days"
                initial={reducido ? false : { opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reducido ? undefined : { opacity: 0, y: -8 }}
                transition={{ duration: 0.25 }}
              >
                {estado.data.dias.map((d, i) => {
                  const esMejor = d.fecha === estado.data.mejorFecha
                  return (
                    <motion.li
                      key={d.fecha}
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
                        <Etiqueta rec={d.recomendacion} texto={d.etiqueta} />
                        <p className="day__reason">{d.motivo}</p>
                      </article>
                    </motion.li>
                  )
                })}
              </motion.ul>
            </AnimatePresence>
          </>
        )}
      </div>
    </section>
  )
}
