import { useState } from 'react'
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
const PAD = { top: 34, right: 24, bottom: 46, left: 48 }

function fechaHoyEnZona(zonaHoraria: string): string {
  const ahora = new Date()
  try {
    const partes = new Intl.DateTimeFormat('en-CA', {
      timeZone: zonaHoraria,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(ahora)
    const parte = (tipo: string) => partes.find((p) => p.type === tipo)?.value
    const anio = parte('year')
    const mes = parte('month')
    const dia = parte('day')
    if (anio && mes && dia) return `${anio}-${mes}-${dia}`
  } catch {
    // Si la zona del proveedor no es válida, usamos la fecha local del dispositivo.
  }
  return [
    ahora.getFullYear(),
    String(ahora.getMonth() + 1).padStart(2, '0'),
    String(ahora.getDate()).padStart(2, '0'),
  ].join('-')
}

export function TemperatureChart({ pronostico, onRetry }: { pronostico: Estado<Pronostico>; onRetry: () => void }) {
  const reducido = useReducedMotion()
  const unidad = useUnidad()
  const sufijo = simboloUnidad(unidad)
  const [puntoActivo, setPuntoActivo] = useState<{ fecha: string; tipo: 'max' | 'min' } | null>(null)

  return (
    <section className="card chart" aria-labelledby="chart-title" id="grafica">
      <h2 id="chart-title" className="card__title">
        Máximas y mínimas · 7 días <span className="chart__unit">({sufijo})</span>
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
        const temperaturas = dias.flatMap((d) => [d.maxima, d.minima])
        const min = temperaturas.length > 0 ? Math.floor(Math.min(...temperaturas)) - 2 : 0
        const max = temperaturas.length > 0 ? Math.ceil(Math.max(...temperaturas)) + 2 : 1
        const x = (i: number) => PAD.left + (i * (W - PAD.left - PAD.right)) / Math.max(1, dias.length - 1)
        const y = (v: number) => PAD.top + ((max - v) * (H - PAD.top - PAD.bottom)) / (max - min)
        const linea = (f: (d: (typeof dias)[number]) => number) =>
          dias.map((d, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)} ${y(f(d)).toFixed(1)}`).join(' ')
        const puntosMaxima = dias.map((d, i) => [x(i), y(d.maxima)] as const)
        const puntosMinima = dias.map((d, i) => [x(i), y(d.minima)] as const).reverse()
        const areaRango = [...puntosMaxima, ...puntosMinima]
          .map(([px, py], i) => `${i === 0 ? 'M' : 'L'}${px.toFixed(1)} ${py.toFixed(1)}`)
          .join(' ') + ' Z'
        const diaConMayorDiferencia = dias.reduce<(typeof dias)[number] | null>(
          (mejor, dia) => !mejor || dia.maxima - dia.minima > mejor.maxima - mejor.minima ? dia : mejor,
          null,
        )
        const rangoMinimo = temperaturas.length > 0 ? Math.round(Math.min(...temperaturas)) : 0
        const rangoMaximo = temperaturas.length > 0 ? Math.round(Math.max(...temperaturas)) : 0
        const diferenciaMayor = diaConMayorDiferencia
          ? Math.round(diaConMayorDiferencia.maxima - diaConMayorDiferencia.minima)
          : 0
        const hoy = fechaHoyEnZona(pronostico.data.zonaHoraria)
        const espacio = dias.length > 1 ? x(1) - x(0) : 48
        const anchoHoy = Math.min(56, espacio * 0.7)

        return (
          <Reveal className="chart__reveal">
            <div className="chart__summary" aria-label="Resumen de temperaturas">
              <div className="chart__summary-item">
                <span>Rango semanal</span>
                <strong>{rangoMinimo}° – {rangoMaximo}{sufijo}</strong>
              </div>
              {diaConMayorDiferencia && (
                <div className="chart__summary-item">
                  <span>Mayor diferencia diaria</span>
                  <strong>{diaCortoDe(diaConMayorDiferencia.fecha)} · {diferenciaMayor}°</strong>
                </div>
              )}
            </div>

            <div className="chart__plot">
              <svg
                viewBox={`0 0 ${W} ${H}`}
                className="chart__svg"
                role="img"
                aria-label={`Gráfica de temperaturas máximas y mínimas de los próximos ${dias.length} días`}
              >
                {dias.map((d, i) => d.fecha === hoy && (
                  <rect
                    key={`hoy-${d.fecha}`}
                    x={Math.max(PAD.left, Math.min(x(i) - anchoHoy / 2, W - PAD.right - anchoHoy))}
                    y={PAD.top}
                    width={anchoHoy}
                    height={H - PAD.top - PAD.bottom}
                    rx="12"
                    className="chart__today-band"
                  />
                ))}

                {[0, 0.5, 1].map((t) => {
                  const valor = max - t * (max - min)
                  const yLinea = PAD.top + t * (H - PAD.top - PAD.bottom)
                  return (
                    <g key={t}>
                      <line
                        x1={PAD.left}
                        x2={W - PAD.right}
                        y1={yLinea}
                        y2={yLinea}
                        className="chart__grid"
                      />
                      <text
                        x={PAD.left - 8}
                        y={yLinea + 4}
                        textAnchor="end"
                        className="chart__axis-label"
                      >
                        {Math.round(valor)}°
                      </text>
                    </g>
                  )
                })}

                {dias.length > 0 && <path d={areaRango} className="chart__range-band" />}

                <motion.path
                  d={linea((d) => d.maxima)}
                  className="chart__line chart__line--max"
                  fill="none"
                  initial={reducido ? false : { pathLength: 0 }}
                  whileInView={reducido ? undefined : { pathLength: 1 }}
                  viewport={{ once: true }}
                  transition={{ duration: 1, ease: 'easeOut' }}
                />
                <motion.path
                  d={linea((d) => d.minima)}
                  className="chart__line chart__line--min"
                  fill="none"
                  initial={reducido ? false : { pathLength: 0 }}
                  whileInView={reducido ? undefined : { pathLength: 1 }}
                  viewport={{ once: true }}
                  transition={{ duration: 1, delay: 0.15, ease: 'easeOut' }}
                />

                {dias.map((d, i) => {
                  const esHoy = d.fecha === hoy
                  const renderPunto = (tipo: 'max' | 'min') => {
                    const temperatura = tipo === 'max' ? d.maxima : d.minima
                    const px = x(i)
                    const py = y(temperatura)
                    const tooltipId = `temperatura-${d.fecha}-${tipo}`
                    const visible = puntoActivo?.fecha === d.fecha && puntoActivo.tipo === tipo
                    const tooltipAncho = 124
                    const tooltipAlto = 44
                    const tooltipX = Math.max(PAD.left, Math.min(px - tooltipAncho / 2, W - PAD.right - tooltipAncho))
                    const tooltipArriba = py > PAD.top + tooltipAlto + 12
                    const tooltipY = tooltipArriba ? py - tooltipAlto - 12 : py + 12
                    const nombreTemperatura = tipo === 'max' ? 'Máxima' : 'Mínima'
                    const etiquetaDia = esHoy ? 'Hoy' : diaCortoDe(d.fecha)

                    return (
                      <g
                        key={tipo}
                        onMouseEnter={() => setPuntoActivo({ fecha: d.fecha, tipo })}
                        onMouseLeave={() => setPuntoActivo(null)}
                        onFocus={() => setPuntoActivo({ fecha: d.fecha, tipo })}
                        onBlur={() => setPuntoActivo(null)}
                      >
                        <motion.circle
                          cx={px}
                          cy={py}
                          r="5"
                          className={`chart__dot chart__dot--${tipo}`}
                          role="img"
                          aria-label={`${nombreTemperatura} de ${etiquetaDia}: ${Math.round(temperatura)} ${sufijo}`}
                          aria-describedby={visible ? tooltipId : undefined}
                          tabIndex={0}
                          initial={reducido ? false : { opacity: 0, scale: 0.4 }}
                          whileInView={reducido ? undefined : { opacity: 1, scale: 1 }}
                          viewport={{ once: true }}
                          transition={{ duration: 0.25, delay: (tipo === 'max' ? 0.35 : 0.45) + i * 0.06 }}
                        />
                        {visible && (
                          <motion.g
                            id={tooltipId}
                            className="chart__tooltip"
                            role="tooltip"
                            aria-label={`${nombreTemperatura} de ${diaLargoDe(d.fecha)}: ${Math.round(temperatura)} ${sufijo}`}
                            initial={reducido ? false : { opacity: 0, scale: 0.88 }}
                            animate={{ opacity: 1, scale: 1 }}
                            transition={reducido ? { duration: 0 } : { duration: 0.18, ease: 'easeOut' }}
                          >
                            <rect
                              x={tooltipX}
                              y={tooltipY}
                              width={tooltipAncho}
                              height={tooltipAlto}
                              rx="9"
                              className="chart__tooltip-bg"
                            />
                            <text x={tooltipX + 10} y={tooltipY + 17} className="chart__tooltip-title">
                              {nombreTemperatura} · {etiquetaDia}
                            </text>
                            <text x={tooltipX + 10} y={tooltipY + 34} className="chart__tooltip-value">
                              {Math.round(temperatura)} {sufijo}
                            </text>
                          </motion.g>
                        )}
                      </g>
                    )
                  }

                  return (
                    <g key={d.fecha}>
                      {renderPunto('max')}
                      {renderPunto('min')}
                      <text
                        x={x(i)}
                        y={y(d.maxima) - 12}
                        textAnchor="middle"
                        className="chart__val chart__val--max"
                      >
                        {Math.round(d.maxima)}°
                      </text>
                      <text
                        x={x(i)}
                        y={y(d.minima) + 22}
                        textAnchor="middle"
                        className="chart__val chart__val--min"
                      >
                        {Math.round(d.minima)}°
                      </text>
                      <text
                        x={x(i)}
                        y={H - 12}
                        textAnchor="middle"
                        className={`chart__day${esHoy ? ' chart__day--hoy' : ''}`}
                      >
                        {esHoy ? 'Hoy' : diaCortoDe(d.fecha)}
                      </text>
                    </g>
                  )
                })}
              </svg>
            </div>

            <ul className="legend" aria-label="Leyenda de temperaturas">
              <li><span className="legend__swatch legend__swatch--max" aria-hidden="true" /> Máxima</li>
              <li><span className="legend__swatch legend__swatch--min" aria-hidden="true" /> Mínima</li>
              <li><span className="legend__swatch legend__swatch--rango" aria-hidden="true" /> Rango entre ambas</li>
            </ul>

            {/* El ancho mínimo de la tabla no debe ensanchar la página en móviles. */}
            <div className="sr-only">
              <table>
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
