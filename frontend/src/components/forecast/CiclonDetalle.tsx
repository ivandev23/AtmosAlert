import { useState } from 'react'
import {
  Activity, ArrowLeft, Compass, ExternalLink, Gauge, MapPin, ShieldAlert, Tornado, TrendingDown, TrendingUp, Wind,
} from 'lucide-react'
import type { CategoriaCiclon, Ciclon, PuntoCiclon, Ubicacion } from '../../types'
import { diaHoraDe, horaDe } from '../../lib/format'
import { ALERTA_TEXTO, COLOR_CATEGORIA, CORTO_CATEGORIA, ORDEN_CATEGORIAS, nombreCategoria } from '../../lib/ciclones'
import { Reveal } from '../ui/Reveal'

interface Props {
  ciclon: Ciclon
  ubicacion: Ubicacion
  onVolverMapa: () => void
  onVerClimaNormal: () => void
}

const ETIQUETA_ESCALA: Record<CategoriaCiclon, string> = {
  depresion: 'Depresión',
  tormenta: 'Tormenta',
  cat1: 'Cat 1',
  cat2: 'Cat 2',
  cat3: 'Cat 3',
  cat4: 'Cat 4',
  cat5: 'Cat 5',
}

function coordsDe(lat: number, lon: number): string {
  const lonN = ((((lon + 180) % 360) + 360) % 360) - 180
  return `${Math.abs(lat).toFixed(2)}° ${lat >= 0 ? 'N' : 'S'}, ${Math.abs(lonN).toFixed(2)}° ${lonN >= 0 ? 'E' : 'O'}`
}

function haceTexto(iso: string, ahoraMs: number): string {
  const min = Math.max(0, Math.round((ahoraMs - Date.parse(iso)) / 60000))
  if (min < 60) return `hace ${min} min`
  if (min < 48 * 60) return `hace ${Math.round(min / 60)} h`
  return `hace ${Math.round(min / 1440)} d`
}

function calcularTendencia(trayectoria: PuntoCiclon[], actual: PuntoCiclon): {
  etiqueta: string
  delta: number
  tipo: 'sube' | 'baja' | 'estable'
} {
  if (trayectoria.length < 2) return { etiqueta: 'Sin variación previa', delta: 0, tipo: 'estable' }
  const previo = trayectoria[trayectoria.length - 2]
  const delta = Math.round(actual.vientoKmh - previo.vientoKmh)
  if (delta >= 8) return { etiqueta: `Intensificándose (+${delta} km/h)`, delta, tipo: 'sube' }
  if (delta <= -8) return { etiqueta: `Debilitándose (${delta} km/h)`, delta, tipo: 'baja' }
  return { etiqueta: 'Intensidad sostenida', delta, tipo: 'estable' }
}

function nivelRiesgoTexto(ciclon: Ciclon): string {
  if (ciclon.alerta === 'roja') return 'ALERTA MÁXIMA · IMPACTO ALTO EN POBLACIÓN'
  if (ciclon.alerta === 'naranja') return 'ALERTA NARANJA · IMPACTO MODERADO'
  if (ciclon.categoria === 'cat3' || ciclon.categoria === 'cat4' || ciclon.categoria === 'cat5')
    return 'SISTEMA MAYOR · VIGILANCIA ACTIVA (MAR ABIERTO)'
  return 'SISTEMA ACTIVO EN SEGUIMIENTO'
}

const W = 680
const H = 220
const PAD = { top: 24, right: 24, bottom: 38, left: 44 }

export function CiclonDetalle({ ciclon, ubicacion, onVolverMapa, onVerClimaNormal }: Props) {
  const [ahoraMs] = useState(() => Date.now())
  const actual = ciclon.actual
  const color = COLOR_CATEGORIA[ciclon.categoria]
  const tendencia = calcularTendencia(ciclon.trayectoria, actual)
  const todosPuntos = [
    ...ciclon.trayectoria.map((p) => ({ punto: p, esPronostico: false })),
    ...ciclon.pronostico.map((p) => ({ punto: p, esPronostico: true })),
  ]
  const idxActualDefault = Math.max(0, ciclon.trayectoria.length - 1)
  const [idxSeleccionado, setIdxSeleccionado] = useState<number | null>(null)
  const idxActivo = idxSeleccionado !== null && idxSeleccionado < todosPuntos.length ? idxSeleccionado : idxActualDefault
  const itemActivo = todosPuntos[idxActivo]

  const picoPronostico = ciclon.pronostico.reduce<PuntoCiclon | null>(
    (max, p) => (!max || p.vientoKmh > max.vientoKmh ? p : max),
    null,
  )
  const picoHistorico = ciclon.trayectoria.reduce<PuntoCiclon>(
    (max, p) => (p.vientoKmh > max.vientoKmh ? p : max),
    actual,
  )

  const maxViento = Math.max(140, ...todosPuntos.map((x) => Math.ceil(x.punto.vientoKmh / 20) * 20))
  const plotW = W - PAD.left - PAD.right
  const plotH = H - PAD.top - PAD.bottom
  const xPos = (i: number) =>
    todosPuntos.length > 1 ? PAD.left + (i / (todosPuntos.length - 1)) * plotW : PAD.left + plotW / 2
  const yPos = (v: number) => PAD.top + plotH - (Math.min(maxViento, Math.max(0, v)) / maxViento) * plotH

  const lineaObs = ciclon.trayectoria
    .map((p, i) => `${i === 0 ? 'M' : 'L'}${xPos(i).toFixed(1)} ${yPos(p.vientoKmh).toFixed(1)}`)
    .join(' ')

  const offsetPron = ciclon.trayectoria.length
  const lineaPron = ciclon.pronostico.length > 0 && ciclon.trayectoria.length > 0
    ? [
        `M${xPos(offsetPron - 1).toFixed(1)} ${yPos(ciclon.trayectoria[offsetPron - 1].vientoKmh).toFixed(1)}`,
        ...ciclon.pronostico.map((p, i) => `L${xPos(offsetPron + i).toFixed(1)} ${yPos(p.vientoKmh).toFixed(1)}`),
      ].join(' ')
    : ''

  const pasoEtiqueta = Math.max(1, Math.ceil(todosPuntos.length / 7))

  return (
    <div className="ciclon-detalle" id="ciclon-detalle">
      {/* Cabecera tensa de comando */}
      <section className={`ciclon-hero ciclon-hero--${ciclon.alerta}`} aria-labelledby="ciclon-titulo">
        <div className="ciclon-hero__top">
          <div className="ciclon-hero__estado">
            <span className="ciclon-hero__pulso" style={{ color }} aria-hidden="true">
              <Tornado size={16} />
            </span>
            <span>{nivelRiesgoTexto(ciclon)}</span>
          </div>
          <div className="ciclon-hero__acciones">
            <button type="button" className="btn btn--soft" onClick={onVolverMapa}>
              <ArrowLeft size={16} aria-hidden="true" /> Volver al mapa
            </button>
            <button type="button" className="btn btn--soft" onClick={onVerClimaNormal}>
              Ver clima estándar
            </button>
            {ciclon.reporte && (
              <a
                href={ciclon.reporte}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn--primary"
              >
                Boletín GDACS <ExternalLink size={15} aria-hidden="true" />
              </a>
            )}
          </div>
        </div>

        <div className="ciclon-hero__grid">
          <div className="ciclon-hero__identidad">
            <p className="ciclon-hero__meta">
              <MapPin size={15} aria-hidden="true" />
              <span>{coordsDe(actual.lat, actual.lon)}</span>
              {ubicacion.region && ubicacion.region !== coordsDe(actual.lat, actual.lon) && (
                <span>· {ubicacion.region}</span>
              )}
              <span>· Agencia {ciclon.agencia}</span>
            </p>
            <h1 id="ciclon-titulo" className="ciclon-hero__nombre">
              {ciclon.nombre}
            </h1>
            <div className="ciclon-hero__sublinea">
              <span className="ciclon-hero__cat-pill" style={{ borderColor: color, color }}>
                <i style={{ background: color }} aria-hidden="true" />
                {nombreCategoria(ciclon.categoria, actual.lat, actual.lon)}
              </span>
              <span className={`ciclon-hero__tendencia ciclon-hero__tendencia--${tendencia.tipo}`}>
                {tendencia.tipo === 'sube' && <TrendingUp size={15} aria-hidden="true" />}
                {tendencia.tipo === 'baja' && <TrendingDown size={15} aria-hidden="true" />}
                {tendencia.tipo === 'estable' && <Activity size={15} aria-hidden="true" />}
                {tendencia.etiqueta}
              </span>
            </div>

            {/* Escala Saffir-Simpson */}
            <ol className="ciclon-escala" aria-label="Escala de intensidad del ciclón">
              {ORDEN_CATEGORIAS.map((cat) => {
                const activa = cat === ciclon.categoria
                return (
                  <li
                    key={cat}
                    className={`ciclon-escala__paso${activa ? ' ciclon-escala__paso--activa' : ''}`}
                    style={activa ? { borderColor: COLOR_CATEGORIA[cat], background: `${COLOR_CATEGORIA[cat]}18` } : undefined}
                    aria-current={activa ? 'step' : undefined}
                  >
                    <strong style={{ color: COLOR_CATEGORIA[cat] }}>{CORTO_CATEGORIA[cat]}</strong>
                    <span>{ETIQUETA_ESCALA[cat]}</span>
                  </li>
                )
              })}
            </ol>
          </div>

          <div className="ciclon-hero__telemetria">
            <div className="ciclon-kpi ciclon-kpi--principal">
              <span className="ciclon-kpi__label">
                <Wind size={15} aria-hidden="true" /> Viento sostenido
              </span>
              <strong className="ciclon-kpi__valor" style={{ color }}>
                {Math.round(actual.vientoKmh)} <small>km/h</small>
              </strong>
              <span className="ciclon-kpi__nota">Último aviso: {diaHoraDe(actual.fecha)} ({haceTexto(actual.fecha, ahoraMs)})</span>
            </div>

            <div className="ciclon-kpis">
              <div className="ciclon-kpi">
                <span className="ciclon-kpi__label">
                  <ShieldAlert size={14} aria-hidden="true" /> Alerta humanitaria
                </span>
                <strong className={`ciclon-kpi__texto punto__alerta--${ciclon.alerta}`}>
                  {ALERTA_TEXTO[ciclon.alerta]}
                </strong>
                <span className="ciclon-kpi__nota">GDACS</span>
              </div>

              <div className="ciclon-kpi">
                <span className="ciclon-kpi__label">
                  <Gauge size={14} aria-hidden="true" /> Presión / Ráfagas
                </span>
                <strong className="ciclon-kpi__texto">
                  {actual.presionHpa !== null ? `${Math.round(actual.presionHpa)} hPa` : 'N/D'}
                  {actual.rafagaKmh !== null ? ` · ${Math.round(actual.rafagaKmh)} km/h` : ''}
                </strong>
                <span className="ciclon-kpi__nota">
                  Máx. observado: {Math.round(picoHistorico.vientoKmh)} km/h
                </span>
              </div>

              <div className="ciclon-kpi">
                <span className="ciclon-kpi__label">
                  <Compass size={14} aria-hidden="true" /> Proyección máxima
                </span>
                <strong className="ciclon-kpi__texto">
                  {picoPronostico
                    ? `${Math.round(picoPronostico.vientoKmh)} km/h`
                    : 'Sin boletín futuro'}
                </strong>
                <span className="ciclon-kpi__nota">
                  {picoPronostico
                    ? `${nombreCategoria(picoPronostico.categoria, picoPronostico.lat, picoPronostico.lon)} · ${diaHoraDe(picoPronostico.fecha)}`
                    : `${ciclon.cono.length > 0 ? 'Cono disponible en el mapa' : 'Solo seguimiento observado'}`}
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Evolución de viento observado y pronosticado */}
      <Reveal className="card ciclon-card">
        <div className="ciclon-card__head">
          <div>
            <p className="ciclon-card__eyebrow">Trayectoria e intensidad</p>
            <h2 className="card__title">Evolución del viento (observado vs. pronóstico)</h2>
          </div>
          <span className="muted">
            {ciclon.trayectoria.length} avisos observados · {ciclon.pronostico.length} puntos pronosticados
          </span>
        </div>

        {itemActivo && (
          <div className="ciclon-inspector" aria-live="polite">
            <span className={`ciclon-tag ${itemActivo.esPronostico ? 'ciclon-tag--pron' : 'ciclon-tag--obs'}`}>
              {itemActivo.esPronostico ? 'Pronóstico' : 'Observado'}
            </span>
            <strong>{diaHoraDe(itemActivo.punto.fecha)}</strong>
            <span>
              {Math.round(itemActivo.punto.vientoKmh)} km/h ·{' '}
              {nombreCategoria(itemActivo.punto.categoria, itemActivo.punto.lat, itemActivo.punto.lon)}
            </span>
            <span className="muted">({coordsDe(itemActivo.punto.lat, itemActivo.punto.lon)})</span>
          </div>
        )}

        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="ciclon-svg"
          role="img"
          aria-label={`Gráfica de intensidad del ciclón ${ciclon.nombre}`}
        >
          {[63, 119, 178].filter((u) => u <= maxViento).map((umbral) => {
            const y = yPos(umbral)
            return (
              <g key={umbral}>
                <line x1={PAD.left} x2={W - PAD.right} y1={y} y2={y} className="ciclon-svg__umbral" />
                <text x={PAD.left - 6} y={y + 4} textAnchor="end" className="lluvia__eje">
                  {umbral}
                </text>
              </g>
            )
          })}
          <text x={PAD.left - 6} y={PAD.top + 4} textAnchor="end" className="lluvia__eje">
            {maxViento}
          </text>

          {lineaObs && <path d={lineaObs} fill="none" className="ciclon-svg__obs" />}
          {lineaPron && <path d={lineaPron} fill="none" className="ciclon-svg__pron" />}

          {todosPuntos.map(({ punto, esPronostico }, i) => {
            const cx = xPos(i)
            const cy = yPos(punto.vientoKmh)
            const activo = i === idxActivo
            const fill = COLOR_CATEGORIA[punto.categoria]
            return (
              <g
                key={`${esPronostico ? 'p' : 'o'}-${punto.fecha}-${i}`}
                tabIndex={0}
                role="button"
                className="lluvia__col"
                aria-label={`${esPronostico ? 'Pronóstico' : 'Observado'} ${diaHoraDe(punto.fecha)}: ${Math.round(punto.vientoKmh)} km/h`}
                onMouseEnter={() => setIdxSeleccionado(i)}
                onFocus={() => setIdxSeleccionado(i)}
                onClick={() => setIdxSeleccionado(i)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    setIdxSeleccionado(i)
                  }
                }}
              >
                <circle cx={cx} cy={cy} r={activo ? 6.5 : 4} fill={esPronostico ? '#fff' : fill} stroke={fill} strokeWidth={2.5} />
                {i % pasoEtiqueta === 0 && (
                  <text x={cx} y={H - 12} textAnchor="middle" className="lluvia__eje">
                    {horaDe(punto.fecha)}
                  </text>
                )}
              </g>
            )
          })}
        </svg>

        <ul className="legend">
          <li><span className="ciclon-swatch ciclon-swatch--obs" aria-hidden="true" /> Observado</li>
          <li><span className="ciclon-swatch ciclon-swatch--pron" aria-hidden="true" /> Pronóstico oficial</li>
          <li className="muted">Líneas guía: 63 km/h (Tormenta), 119 km/h (Cat 1), 178 km/h (Cat 3 mayor)</li>
        </ul>
      </Reveal>

      {/* Próximos boletines proyectados + historial reciente */}
      <div className="ciclon-columnas">
        <section className="card ciclon-card" aria-label="Trayectoria pronosticada">
          <h3 className="lluvia__subtitulo">Boletines proyectados ({ciclon.pronostico.length})</h3>
          {ciclon.pronostico.length === 0 ? (
            <p className="muted">GDACS no reporta posiciones futuras adicionales para este sistema.</p>
          ) : (
            <ul className="ciclon-lista">
              {ciclon.pronostico.map((p, i) => (
                <li key={`${p.fecha}-${i}`} className="ciclon-lista__item">
                  <div>
                    <strong>{diaHoraDe(p.fecha)}</strong>
                    <span className="muted">{coordsDe(p.lat, p.lon)}</span>
                  </div>
                  <div className="ciclon-lista__der">
                    <strong>{Math.round(p.vientoKmh)} km/h</strong>
                    <span className="ciclon-lista__cat" style={{ color: COLOR_CATEGORIA[p.categoria] }}>
                      {nombreCategoria(p.categoria, p.lat, p.lon)}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card ciclon-card" aria-label="Historial observado reciente">
          <h3 className="lluvia__subtitulo">Historial observado reciente</h3>
          <ul className="ciclon-lista">
            {[...ciclon.trayectoria].reverse().slice(0, 8).map((p, i) => (
              <li key={`${p.fecha}-${i}`} className="ciclon-lista__item">
                <div>
                  <strong>{diaHoraDe(p.fecha)}</strong>
                  <span className="muted">{coordsDe(p.lat, p.lon)}</span>
                </div>
                <div className="ciclon-lista__der">
                  <strong>{Math.round(p.vientoKmh)} km/h</strong>
                  <span className="ciclon-lista__cat" style={{ color: COLOR_CATEGORIA[p.categoria] }}>
                    {nombreCategoria(p.categoria, p.lat, p.lon)}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  )
}
