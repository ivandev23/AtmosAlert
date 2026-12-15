import type { CSSProperties } from 'react'
import { MapPin } from 'lucide-react'
import type { DiaLluvia, DiaPronostico, HoraLluvia, Ubicacion } from '../../types'
import { useUnidad } from '../../hooks/useUnidad'
import { diaLargoDe, horaLocal } from '../../lib/format'
import { cieloDia, clasificarDiaLluvia, formatearMm, rangoNivelDia } from '../../lib/lluvia'
import { aUnidad } from '../../lib/temperatura'
import { etiquetaClima, nivelUv } from '../../lib/weather'
import { etiquetaViento } from '../../lib/viento'
import { NubeLluvia } from '../ui/NubeLluvia'
import { AnimatedNumber } from '../ui/AnimatedNumber'
import './detalleDiaLluvia.css'

interface Props {
  dia: DiaLluvia
  /** Pronóstico del clima de ese día; sin él no hay temperatura, estado del cielo, viento ni UV. */
  clima?: DiaPronostico
  /** Horas de lluvia de esa fecha: solo existen para hoy y mañana. */
  horas: HoraLluvia[]
  ubicacion: Ubicacion
  tituloId?: string
}

/** Contenido del detalle de un día: lo usan la tarjeta flotante (PC) y el diálogo (móvil). */
export function DetalleDiaLluvia({ dia, clima, horas, ubicacion, tituloId }: Props) {
  const unidad = useUnidad()
  const info = clasificarDiaLluvia(dia.precipitacionMm, dia.probabilidadMaxLluvia)
  const grados = (celsius: number) => `${Math.round(aUnidad(celsius, unidad))}°`
  const lugar = [ubicacion.nombre, ubicacion.region, ubicacion.pais].filter(Boolean).join(', ')

  return (
    <div className={`detalle-lluvia detalle-lluvia--${cieloDia(info.nivel, info.conSol)}`}>
      <header className="detalle-lluvia__head">
        <h3 id={tituloId} className="detalle-lluvia__fecha">{diaLargoDe(dia.fecha)}</h3>
        <p className="detalle-lluvia__lugar">
          <MapPin size={14} aria-hidden="true" />
          <span>{lugar}</span>
        </p>
      </header>

      <div className="detalle-lluvia__principal">
        <NubeLluvia
          nivel={info.nivel}
          conSol={info.conSol}
          etiqueta={info.etiqueta}
          sinCielo
          className="detalle-lluvia__nube"
        />
        <div>
          {clima && (
            <p className="detalle-lluvia__temp">
              <span className="sr-only">Máxima </span>
              <strong>
                {/* La cifra sube contando; el lector de pantalla oye solo el valor final. */}
                <span aria-hidden="true">
                  <AnimatedNumber value={Math.round(aUnidad(clima.maxima, unidad))} duration={0.7} suffix="°" />
                </span>
                <span className="sr-only">{grados(clima.maxima)}</span>
              </strong>
              <span className="sr-only">, mínima </span>
              <span className="detalle-lluvia__min">{grados(clima.minima)}</span>
            </p>
          )}
          {clima && <p className="detalle-lluvia__cielo-texto">{etiquetaClima(clima.codigoClima)}</p>}
        </div>
      </div>

      <p className="detalle-lluvia__intensidad">
        <strong>{info.etiqueta}</strong>
        <span>{rangoNivelDia(info.nivel)}</span>
      </p>

      <dl className="detalle-lluvia__datos">
        <div className="detalle-lluvia__dato">
          <dt>Lluvia</dt>
          <dd><strong>{formatearMm(dia.precipitacionMm)} mm</strong></dd>
        </div>
        <div className="detalle-lluvia__dato">
          <dt>Probabilidad máx.</dt>
          <dd><strong>{Math.round(dia.probabilidadMaxLluvia)}%</strong></dd>
        </div>
        {clima && (
          <div className="detalle-lluvia__dato">
            <dt>Viento máx.</dt>
            <dd>
              <strong>{Math.round(clima.vientoMaxKmh)} km/h</strong>
              <span>{etiquetaViento(clima.vientoMaxKmh)}</span>
            </dd>
          </div>
        )}
        {clima && (
          <div className="detalle-lluvia__dato">
            <dt>Índice UV</dt>
            <dd>
              <strong>{Math.round(clima.uv)}</strong>
              <span>{nivelUv(clima.uv)}</span>
            </dd>
          </div>
        )}
      </dl>

      {horas.length > 0 && <LluviaPorHoras horas={horas} />}
    </div>
  )
}

function LluviaPorHoras({ horas }: { horas: HoraLluvia[] }) {
  const maxMm = Math.max(1, ...horas.map((h) => h.precipitacionMm))
  const pico = horas.reduce((a, b) => (b.precipitacionMm > a.precipitacionMm ? b : a))
  const resumen = pico.precipitacionMm > 0
    ? `Más lluvia a las ${horaLocal(pico.hora)} con ${formatearMm(pico.precipitacionMm)} mm`
    : 'Sin lluvia en estas horas'

  return (
    <section className="detalle-lluvia__horas" aria-label="Lluvia por horas">
      <div className="detalle-lluvia__horas-head">
        <span>Lluvia por horas</span>
        <span>{resumen}</span>
      </div>
      {/* Siempre 24 columnas: hoy empieza a media mañana y así cada hora cae en su sitio. */}
      <div className="detalle-lluvia__barras" aria-hidden="true">
        {Array.from({ length: 24 }, (_, hora) => {
          const h = horas.find((x) => Number(horaLocal(x.hora).slice(0, 2)) === hora)
          return (
            <div key={hora} className="detalle-lluvia__col">
              {h && (
                <span
                  className="detalle-lluvia__barra"
                  style={{
                    height: `${h.precipitacionMm > 0 ? Math.max(8, (h.precipitacionMm / maxMm) * 100) : 0}%`,
                    '--h': hora,
                  } as CSSProperties}
                />
              )}
              {hora % 6 === 0 && <span className="detalle-lluvia__hora">{String(hora).padStart(2, '0')}</span>}
            </div>
          )
        })}
      </div>
    </section>
  )
}
