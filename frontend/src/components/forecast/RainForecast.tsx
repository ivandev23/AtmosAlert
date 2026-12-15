import { useState, type CSSProperties } from 'react'
import {
  CloudDrizzle, CloudOff, CloudRain, CloudRainWind, Clock, Droplets, Info, Umbrella,
} from 'lucide-react'
import type { DiaLluvia, DiaPronostico, Pronostico, RespuestaLluvia, Ubicacion } from '../../types'
import type { Estado } from '../../hooks/useFetch'
import { useEnPantalla } from '../../hooks/useEnPantalla'
import { useUnidad } from '../../hooks/useUnidad'
import { aUnidad } from '../../lib/temperatura'
import { diaCortoDe, diaLargoDe, horaLocal, numeroDia } from '../../lib/format'
import {
  UMBRALES_LLUVIA, clasificarDiaLluvia, clasificarIntensidadLluvia, formatearHoraLluviaLocal, formatearMm,
  proximaHoraConLluvia, type NivelIntensidadLluvia,
} from '../../lib/lluvia'
import { Skeleton } from '../ui/Skeleton'
import { ErrorCard } from '../ui/ErrorCard'
import { Reveal } from '../ui/Reveal'
import { NubeLluvia } from '../ui/NubeLluvia'

/** Lista de 7 días. Va aparte para observar su visibilidad desde que se monta. */
function ResumenDias({ dias, temperaturas }: { dias: DiaLluvia[]; temperaturas: Map<string, DiaPronostico> }) {
  const [ref, visible] = useEnPantalla<HTMLUListElement>()
  const unidad = useUnidad()
  const grados = (celsius: number) => `${Math.round(aUnidad(celsius, unidad))}°`

  return (
    <ul
      ref={ref}
      className={`lluvia__dias${visible ? '' : ' lluvia__dias--pausado'}`}
      aria-label="Resumen de lluvia de 7 días"
      // Cuando las tarjetas no caben, la fila se desliza: con el foco, las flechas del teclado la mueven.
      tabIndex={0}
    >
      {dias.map((dia, i) => {
        const info = clasificarDiaLluvia(dia.precipitacionMm, dia.probabilidadMaxLluvia)
        const temp = temperaturas.get(dia.fecha)
        return (
          <li key={dia.fecha} className="lluvia__dia" style={{ '--i': i } as CSSProperties}>
            <div className="lluvia__dia-nombre">
              <strong>{i === 0 ? 'Hoy' : diaCortoDe(dia.fecha)}</strong>
              <span>{numeroDia(dia.fecha)}</span>
              <span className="sr-only">{diaLargoDe(dia.fecha)}</span>
            </div>
            <NubeLluvia nivel={info.nivel} conSol={info.conSol} etiqueta={info.etiqueta} />
            {temp && (
              <p className="lluvia__dia-temp">
                <span className="sr-only">Máxima </span>
                <strong>{grados(temp.maxima)}</strong>
                <span className="sr-only">, mínima </span>
                <span className="lluvia__dia-min">{grados(temp.minima)}</span>
              </p>
            )}
            <div className="lluvia__dia-datos">
              <strong>
                <Droplets size={13} aria-hidden="true" />
                {formatearMm(dia.precipitacionMm)} mm
              </strong>
              <span>
                {Math.round(dia.probabilidadMaxLluvia)}% máx.
                <span className="lluvia__dia-sep"> · </span>
                <span className="lluvia__dia-estado">{info.nivel === 'seco' ? 'Seco' : 'Con lluvia'}</span>
              </span>
            </div>
          </li>
        )
      })}
    </ul>
  )
}

const ICONOS_INTENSIDAD: Record<NivelIntensidadLluvia, typeof CloudRain> = {
  sin_lluvia: CloudOff,
  ligera: CloudDrizzle,
  moderada: CloudRain,
  fuerte: CloudRainWind,
}

function BadgeIntensidad({ nivel, texto }: { nivel: NivelIntensidadLluvia; texto: string }) {
  const Icon = ICONOS_INTENSIDAD[nivel]
  return (
    <span className={`lluvia-badge lluvia-badge--${nivel}`}>
      <Icon size={15} aria-hidden="true" />
      <span>{texto}</span>
    </span>
  )
}

interface Props {
  ubicacion: Ubicacion
  lluvia: Estado<RespuestaLluvia>
  /** Solo aporta la máxima y mínima de cada día; si no está listo, las tarjetas salen sin temperatura. */
  pronostico?: Estado<Pronostico>
  onRetry: () => void
}

const W = 680
const H = 220
const PAD = { top: 24, right: 34, bottom: 38, left: 36 }

export function RainForecast({ ubicacion, lluvia, pronostico, onRetry }: Props) {
  const [ventanaHoras, setVentanaHoras] = useState<24 | 48>(24)
  const [indiceSeleccionado, setIndiceSeleccionado] = useState<number | null>(null)
  const temperaturas = new Map(
    pronostico?.status === 'ready' ? pronostico.data.dias.map((d) => [d.fecha, d] as const) : [],
  )

  return (
    <section className="card lluvia" aria-labelledby="lluvia-title" id="lluvia">
      <div className="lluvia__head">
        <div>
          <p className="lluvia__eyebrow">
            <Umbrella size={15} aria-hidden="true" />
            <span>Pronóstico de lluvia · Modelo numérico (no radar)</span>
          </p>
          <h2 id="lluvia-title" className="card__title lluvia__title">
            Lluvia en {ubicacion.nombre}
          </h2>
        </div>

        {lluvia.status === 'ready' && (() => {
          const intensidad = clasificarIntensidadLluvia(lluvia.data.ahora.precipitacionMm)
          return <BadgeIntensidad nivel={intensidad.nivel} texto={`Ahora: ${intensidad.etiqueta}`} />
        })()}
      </div>

      {lluvia.status === 'loading' && (
        <div className="lluvia__loading">
          <Skeleton className="skeleton--metric" label="Cargando pronóstico de lluvia" />
          <Skeleton className="skeleton--chart" />
        </div>
      )}

      {lluvia.status === 'error' && (
        <ErrorCard
          titulo="No se pudo cargar el pronóstico de lluvia"
          mensaje={lluvia.message}
          onRetry={onRetry}
        />
      )}

      {lluvia.status === 'ready' && (() => {
        const d = lluvia.data
        const fechaHoy = d.actualizado.slice(0, 10)
        const intensidadAhora = clasificarIntensidadLluvia(d.ahora.precipitacionMm)
        const proxima = proximaHoraConLluvia(d.horas)
        const hoyTotalMm = d.dias[0]?.precipitacionMm ?? 0

        const horasVisibles = d.horas.slice(0, ventanaHoras)
        const maxMm = Math.max(UMBRALES_LLUVIA.fuerteDesdeMm, ...horasVisibles.map((h) => h.precipitacionMm))
        const plotW = W - PAD.left - PAD.right
        const plotH = H - PAD.top - PAD.bottom
        const pasoX = plotW / Math.max(1, horasVisibles.length)
        const anchoBarra = Math.max(4, pasoX * 0.62)
        const xCentro = (i: number) => PAD.left + i * pasoX + pasoX / 2
        const yProb = (pct: number) => PAD.top + plotH - (Math.min(100, Math.max(0, pct)) / 100) * plotH
        const lineaProb = horasVisibles
          .map((h, i) => `${i === 0 ? 'M' : 'L'}${xCentro(i).toFixed(1)} ${yProb(h.probabilidadLluvia).toFixed(1)}`)
          .join(' ')
        const pasoEtiqueta = ventanaHoras === 24 ? 3 : 6

        const idxInspect =
          indiceSeleccionado !== null && indiceSeleccionado < horasVisibles.length
            ? indiceSeleccionado
            : (proxima && proxima.indice < horasVisibles.length ? proxima.indice : 0)
        const horaInspect = horasVisibles[idxInspect]
        const intensidadInspect = horaInspect ? clasificarIntensidadLluvia(horaInspect.precipitacionMm) : null

        return (
          <Reveal className="lluvia__cuerpo">
            {/* Tarjeta resumen "Lluvia" */}
            <div className="lluvia__resumen" aria-label="Resumen actual de lluvia">
              <div className="lluvia__dato">
                <span className="lluvia__dato-label">Probabilidad ahora</span>
                <strong className="lluvia__dato-valor">{Math.round(d.ahora.probabilidadLluvia)}%</strong>
                <span className="lluvia__dato-nota">En la hora local actual</span>
              </div>

              <div className="lluvia__dato">
                <span className="lluvia__dato-label">Milímetros esperados</span>
                <strong className="lluvia__dato-valor">{formatearMm(d.ahora.precipitacionMm)} mm</strong>
                <span className="lluvia__dato-nota">Acumulado hoy: {formatearMm(hoyTotalMm)} mm</span>
              </div>

              <div className="lluvia__dato">
                <span className="lluvia__dato-label">Próxima hora con lluvia</span>
                <strong className="lluvia__dato-valor lluvia__dato-valor--texto">
                  {proxima
                    ? (proxima.indice === 0
                        ? `En curso · ${horaLocal(proxima.hora.hora)}`
                        : formatearHoraLluviaLocal(proxima.hora.hora, fechaHoy))
                    : 'Sin lluvia en 48 h'}
                </strong>
                <span className="lluvia__dato-nota">
                  {proxima
                    ? `${formatearMm(proxima.hora.precipitacionMm)} mm · ${clasificarIntensidadLluvia(proxima.hora.precipitacionMm).etiqueta}`
                    : `Bajo ${UMBRALES_LLUVIA.ligeraDesdeMm} mm/h`}
                </span>
              </div>

              <div className="lluvia__dato">
                <span className="lluvia__dato-label">Intensidad ahora</span>
                <div className="lluvia__dato-badge">
                  <BadgeIntensidad nivel={intensidadAhora.nivel} texto={intensidadAhora.etiqueta} />
                </div>
                <span className="lluvia__dato-nota">
                  Umbrales: {UMBRALES_LLUVIA.ligeraDesdeMm} / {UMBRALES_LLUVIA.moderadaDesdeMm} / {UMBRALES_LLUVIA.fuerteDesdeMm} mm/h
                </span>
              </div>
            </div>

            {/* Gráfica por horas (24 o 48 h) */}
            <div className="lluvia__bloque">
              <div className="lluvia__bloque-head">
                <div>
                  <h3 className="lluvia__subtitulo">Pronóstico de lluvia por horas</h3>
                  <p className="muted">Hora local de {ubicacion.nombre} ({d.zonaHoraria})</p>
                </div>
                <div className="lluvia__rango" role="group" aria-label="Ventana horaria">
                  {([24, 48] as const).map((h) => (
                    <button
                      key={h}
                      type="button"
                      className="lluvia__rango-btn"
                      aria-pressed={ventanaHoras === h}
                      onClick={() => {
                        setVentanaHoras(h)
                        setIndiceSeleccionado(null)
                      }}
                    >
                      Próximas {h} h
                    </button>
                  ))}
                </div>
              </div>

              {horaInspect && intensidadInspect && (
                <div className="lluvia__detalle-hora" aria-live="polite">
                  <Droplets size={16} aria-hidden="true" />
                  <span>
                    <strong>{formatearHoraLluviaLocal(horaInspect.hora, fechaHoy)}</strong>:{' '}
                    {formatearMm(horaInspect.precipitacionMm)} mm · {Math.round(horaInspect.probabilidadLluvia)}% prob.
                  </span>
                  <BadgeIntensidad nivel={intensidadInspect.nivel} texto={intensidadInspect.etiqueta} />
                </div>
              )}

              <svg
                viewBox={`0 0 ${W} ${H}`}
                className="lluvia__svg"
                role="img"
                aria-label={`Gráfica del pronóstico de lluvia de las próximas ${horasVisibles.length} horas`}
              >
                {[0, 0.5, 1].map((t) => {
                  const y = PAD.top + t * plotH
                  const mmEtiqueta = ((1 - t) * maxMm).toFixed(1)
                  return (
                    <g key={t}>
                      <line x1={PAD.left} x2={W - PAD.right} y1={y} y2={y} className="chart__grid" />
                      <text x={PAD.left - 6} y={y + 4} textAnchor="end" className="lluvia__eje">
                        {mmEtiqueta}
                      </text>
                      <text x={W - PAD.right + 6} y={y + 4} textAnchor="start" className="lluvia__eje">
                        {Math.round((1 - t) * 100)}%
                      </text>
                    </g>
                  )
                })}

                {horasVisibles.map((h, i) => {
                  const info = clasificarIntensidadLluvia(h.precipitacionMm)
                  const barH = h.precipitacionMm > 0 ? Math.max(3, (h.precipitacionMm / maxMm) * plotH) : 0
                  const y = PAD.top + plotH - barH
                  const activo = i === idxInspect
                  return (
                    <g
                      key={h.hora}
                      className="lluvia__col"
                      tabIndex={0}
                      role="button"
                      aria-label={`${formatearHoraLluviaLocal(h.hora, fechaHoy)}: ${formatearMm(h.precipitacionMm)} mm, ${Math.round(h.probabilidadLluvia)}% probabilidad, ${info.etiqueta}`}
                      onMouseEnter={() => setIndiceSeleccionado(i)}
                      onFocus={() => setIndiceSeleccionado(i)}
                      onClick={() => setIndiceSeleccionado(i)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault()
                          setIndiceSeleccionado(i)
                        }
                      }}
                    >
                      <rect
                        x={PAD.left + i * pasoX}
                        y={PAD.top}
                        width={pasoX}
                        height={plotH}
                        fill={activo ? 'rgb(11 110 133 / 8%)' : 'transparent'}
                      />
                      {barH > 0 && (
                        <rect
                          x={xCentro(i) - anchoBarra / 2}
                          y={y}
                          width={anchoBarra}
                          height={barH}
                          rx={3}
                          fill={info.colorBarra}
                          opacity={activo ? 1 : 0.85}
                        />
                      )}
                      {i % pasoEtiqueta === 0 && (
                        <text x={xCentro(i)} y={H - 12} textAnchor="middle" className="lluvia__eje">
                          {horaLocal(h.hora)}
                        </text>
                      )}
                    </g>
                  )
                })}

                {horasVisibles.length > 1 && (
                  <path d={lineaProb} fill="none" className="lluvia__linea-prob" />
                )}
              </svg>

              <ul className="legend">
                <li>
                  <span className="lluvia__swatch lluvia__swatch--barra" aria-hidden="true" /> Precipitación (mm/h)
                </li>
                <li>
                  <span className="lluvia__swatch lluvia__swatch--prob" aria-hidden="true" /> Probabilidad (%)
                </li>
              </ul>

              <div className="sr-only">
                <table>
                  <caption>Pronóstico de lluvia por hora</caption>
                  <thead>
                    <tr><th>Hora local</th><th>Precipitación (mm)</th><th>Probabilidad</th><th>Intensidad</th></tr>
                  </thead>
                  <tbody>
                    {horasVisibles.map((h) => (
                      <tr key={h.hora}>
                        <td>{formatearHoraLluviaLocal(h.hora, fechaHoy)}</td>
                        <td>{formatearMm(h.precipitacionMm)} mm</td>
                        <td>{Math.round(h.probabilidadLluvia)}%</td>
                        <td>{clasificarIntensidadLluvia(h.precipitacionMm).etiqueta}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Resumen de 7 días */}
            <div className="lluvia__bloque">
              <h3 className="lluvia__subtitulo">Pronóstico de lluvia · 7 días</h3>
              <ResumenDias dias={d.dias} temperaturas={temperaturas} />
            </div>

            <footer className="lluvia__pie">
              <span>
                <Info size={14} aria-hidden="true" /> Pronóstico de lluvia · Fuente: <strong>{d.fuente}</strong> (modelo numérico, no es radar)
              </span>
              <span>
                <Clock size={14} aria-hidden="true" /> Actualizado {horaLocal(d.actualizado)} ({d.zonaHoraria})
              </span>
            </footer>
          </Reveal>
        )
      })()}
    </section>
  )
}
