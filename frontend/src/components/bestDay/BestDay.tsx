import { useRef, type ReactNode } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { TriangleAlert } from 'lucide-react'
import type { ActividadId, RespuestaMejorDia, Ubicacion } from '../../types'
import type { Estado } from '../../hooks/useFetch'
import { ACTIVIDADES } from '../../lib/cities'
import { Reveal } from '../ui/Reveal'
import { Skeleton } from '../ui/Skeleton'
import { ErrorCard } from '../ui/ErrorCard'
import { DiaCard } from './DiaCard'

interface Props {
  ubicacion: Ubicacion
  actividad: ActividadId
  actividades?: ActividadId[]
  onActividad: (a: ActividadId) => void
  selector?: ReactNode
  estado: Estado<RespuestaMejorDia>
  onRetry: () => void
}

export function BestDay({ ubicacion, actividad, actividades, onActividad, selector, estado, onRetry }: Props) {
  const reducido = useReducedMotion()
  const tabs = useRef<(HTMLButtonElement | null)[]>([])
  const listaActividades = actividades
    ? ACTIVIDADES.filter((a) => actividades.includes(a.id))
    : ACTIVIDADES

  // Flechas izquierda/derecha entre pestañas (patrón WAI-ARIA).
  const teclas = (e: React.KeyboardEvent, i: number) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return
    e.preventDefault()
    if (listaActividades.length === 0) return
    const n = (i + (e.key === 'ArrowRight' ? 1 : -1) + listaActividades.length) % listaActividades.length
    onActividad(listaActividades[n].id)
    tabs.current[n]?.focus()
  }

  return (
    <section className="best" id="mejor-dia" aria-labelledby="best-title">
      <Reveal>
        <h2 id="best-title" className="section-title">Mejor día para ir</h2>
        <p className="muted best__sub">Próximos 7 días en {ubicacion.nombre}, según tu actividad.</p>

        <div className="best__controles">
          {selector}

          <div className="tabs" role="tablist" aria-label="Actividad">
            {listaActividades.map((a, i) => (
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
              <p className="note">Sin cobertura de alertas del NWS en este lugar: los puntajes solo usan el pronóstico.</p>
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
                {estado.data.dias.map((d, i) => (
                  <DiaCard
                    key={d.fecha}
                    dia={d}
                    actividad={actividad}
                    indice={i}
                    esMejor={d.fecha === estado.data.mejorFecha}
                  />
                ))}
              </motion.ul>
            </AnimatePresence>
          </>
        )}
      </div>
    </section>
  )
}
