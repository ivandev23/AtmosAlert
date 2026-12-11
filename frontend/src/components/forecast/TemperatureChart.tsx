import { motion, useReducedMotion } from 'motion/react'
import type { Pronostico } from '../../types'
import type { Estado } from '../../hooks/useFetch'
import { diaCortoDe, diaLargoDe } from '../../lib/format'
import { aUnidad, simboloUnidad } from '../../lib/temperatura'
import { useUnidad } from '../../hooks/useUnidad'
import { Reveal } from '../ui/Reveal'
import { Skeleton } from '../ui/Skeleton'
import { ErrorCard } from '../ui/ErrorCard'

const W = 640
const H = 280
const PAD = { top: 32, right: 28, bottom: 44, left: 28 }

export function TemperatureChart({ pronostico, onRetry }: { pronostico: Estado<Pronostico>; onRetry: () => void }) {
  const reducido = useReducedMotion()
  const unidad = useUnidad()
  const sufijo = simboloUnidad(unidad)

  return (
    <section className="card chart" aria-labelledby="chart-title" id="grafica">
      <h2 id="chart-title" className="card__title">
        Máximas y mínimas · 7 días
      </h2>

      {pronostico.status === 'loading' && <Skeleton className="skeleton--chart" label="Cargando gráfica" />}
      {pronostico.status === 'error' && (
        <ErrorCard titulo="No se pudo cargar la gráfica" mensaje={pronostico.message} onRetry={onRetry} />
      )}

      {pronostico.status === 'ready' && (() => {
        const dias = pronostico.data.dias.map((d) => ({
          ...d,
          maxima: aUnidad(d.maxima, unidad),
          minima: aUnidad(d.minima, unidad),
        }))
        const todas = dias.flatMap((d) => [d.maxima, d.minima])
        const min = Math.floor(Math.min(...todas)) - 2
        const max = Math.ceil(Math.max(...todas)) + 2
        const x = (i: number) => PAD.left + (i * (W - PAD.left - PAD.right)) / Math.max(1, dias.length - 1)
        const y = (v: number) => PAD.top + ((max - v) * (H - PAD.top - PAD.bottom)) / (max - min)
        const linea = (f: (d: (typeof dias)[number]) => number) =>
          dias.map((d, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)} ${y(f(d)).toFixed(1)}`).join(' ')

        return (
          <Reveal>
            <svg viewBox={`0 0 ${W} ${H}`} className="chart__svg" role="img"
              aria-label={`Gráfica de temperaturas máximas y mínimas de los próximos ${dias.length} días`}>
              {[0, 0.5, 1].map((t) => (
                <line key={t} x1={PAD.left} x2={W - PAD.right} y1={PAD.top + t * (H - PAD.top - PAD.bottom)}
                  y2={PAD.top + t * (H - PAD.top - PAD.bottom)} className="chart__grid" />
              ))}

              <motion.path d={linea((d) => d.maxima)} className="chart__line chart__line--max" fill="none"
                initial={reducido ? false : { pathLength: 0 }} whileInView={{ pathLength: 1 }}
                viewport={{ once: true }} transition={{ duration: 1, ease: 'easeOut' }} />
              <motion.path d={linea((d) => d.minima)} className="chart__line chart__line--min" fill="none"
                initial={reducido ? false : { pathLength: 0 }} whileInView={{ pathLength: 1 }}
                viewport={{ once: true }} transition={{ duration: 1, delay: 0.15, ease: 'easeOut' }} />

              {dias.map((d, i) => (
                <g key={d.fecha}>
                  <circle cx={x(i)} cy={y(d.maxima)} r="5" className="chart__dot chart__dot--max" />
                  <circle cx={x(i)} cy={y(d.minima)} r="5" className="chart__dot chart__dot--min" />
                  <text x={x(i)} y={y(d.maxima) - 12} textAnchor="middle" className="chart__val">{Math.round(d.maxima)}°</text>
                  <text x={x(i)} y={y(d.minima) + 22} textAnchor="middle" className="chart__val chart__val--min">{Math.round(d.minima)}°</text>
                  <text x={x(i)} y={H - 12} textAnchor="middle" className="chart__day">{diaCortoDe(d.fecha)}</text>
                </g>
              ))}
            </svg>

            <ul className="legend">
              <li><span className="legend__swatch legend__swatch--max" aria-hidden="true" /> Máxima (línea continua)</li>
              <li><span className="legend__swatch legend__swatch--min" aria-hidden="true" /> Mínima (línea punteada)</li>
            </ul>

            <div className="sr-only">
              <table className="sr-only">
                <caption>Temperaturas por día</caption>
                <thead><tr><th>Día</th><th>Máxima</th><th>Mínima</th></tr></thead>
                <tbody>
                  {dias.map((d) => (
                    <tr key={d.fecha}><td>{diaLargoDe(d.fecha)}</td><td>{Math.round(d.maxima)}{sufijo}</td><td>{Math.round(d.minima)}{sufijo}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Reveal>
        )
      })()}
    </section>
  )
}
