import { useState } from 'react'
import { Ban, CircleCheck, Clock, TriangleAlert, WifiOff } from 'lucide-react'
import type { Alerta, RespuestaAlertas } from '../../types'
import type { Estado } from '../../hooks/useFetch'
import { diaHoraDe } from '../../lib/format'
import { Skeleton } from '../ui/Skeleton'
import { AlertaModal } from './AlertaModal'
import './alertas.css'

interface Props {
  estado: Estado<RespuestaAlertas>
  onRetry: () => void
}

export function AlertBanner({ estado, onRetry }: Props) {
  const [alertaActiva, setAlertaActiva] = useState<Alerta | null>(null)

  if (estado.status === 'loading') return <Skeleton className="skeleton--banner" label="Consultando alertas" />

  if (estado.status === 'error' || estado.data.estado === 'no_disponible') {
    return (
      <section className="banner banner--error" role="alert" aria-label="Alertas no disponibles">
        <WifiOff size={24} aria-hidden="true" />
        <div className="banner__body">
          <h2 className="banner__title">No se pudieron consultar las alertas</h2>
          <p className="banner__text">
            No sabemos si hay alertas vigentes en este lugar. No asumas que no las hay: revisa weather.gov.
          </p>
        </div>
        <button type="button" className="btn btn--outline" onClick={onRetry}>
          Reintentar
        </button>
      </section>
    )
  }

  if (estado.data.estado === 'sin_cobertura') {
    return (
      <section className="banner banner--info" aria-label="Sin cobertura de alertas oficiales">
        <Ban size={24} aria-hidden="true" />
        <div className="banner__body">
          <h2 className="banner__title">Sin cobertura de alertas oficiales para este lugar</h2>
          <p className="banner__text">
            Las alertas oficiales del NWS solo cubren Estados Unidos. Consulta a las autoridades locales.
          </p>
        </div>
      </section>
    )
  }

  if (estado.data.alertas.length === 0) {
    return (
      <section className="banner banner--ok" aria-label="Sin alertas vigentes">
        <CircleCheck size={24} aria-hidden="true" />
        <div className="banner__body">
          <h2 className="banner__title">Sin alertas vigentes</h2>
          <p className="banner__text">El NWS no reporta alertas activas para este lugar ahora mismo.</p>
        </div>
      </section>
    )
  }

  return (
    <>
      <div className="banner-list">
        {estado.data.alertas.map((a, i) => (
          <section
            key={`${a.evento}-${i}`}
            className="banner banner--alert banner--alerta-grid"
            role="alert"
            aria-label={`Alerta: ${a.evento}`}
          >
            <TriangleAlert size={24} aria-hidden="true" />
            <div className="banner__body">
              <p className="banner__kicker">Alerta vigente · Severidad {a.severidad}</p>
              <h2 className="banner__title">{a.evento}</h2>
              <p className="banner__text">{a.titular}</p>
              <p className="banner__text">{a.zona}</p>
              <p className="banner__meta">
                <Clock size={16} aria-hidden="true" /> Vence {diaHoraDe(a.expira)} · Fuente: {a.fuente}
              </p>
            </div>
            <button
              type="button"
              className="banner__detalle-btn"
              aria-label={`Ver explicación y precauciones de ${a.evento}`}
              title="Ver explicación y cómo evitar el problema"
              onClick={() => setAlertaActiva(a)}
            >
              <TriangleAlert size={20} aria-hidden="true" />
              <span>Cómo cuidarte</span>
            </button>
          </section>
        ))}
      </div>

      <AlertaModal alerta={alertaActiva} onCerrar={() => setAlertaActiva(null)} />
    </>
  )
}
