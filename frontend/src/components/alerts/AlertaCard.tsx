import { AlertOctagon, Clock, Info, Languages, ShieldAlert, TriangleAlert } from 'lucide-react'
import type { Alerta } from '../../types'
import { detalleDeAlerta } from '../../lib/alertas'
import { diaHoraDe } from '../../lib/format'
import { AlertaIlustracion } from './AlertaIlustracion'

type NivelSeveridad = 'extrema' | 'severa' | 'moderada' | 'menor' | 'general'

function nivelSeveridad(severidad: string): NivelSeveridad {
  const s = severidad.trim().toLowerCase()
  if (s.includes('extrem')) return 'extrema'
  if (s.includes('sever')) return 'severa'
  if (s.includes('moder')) return 'moderada'
  if (s.includes('menor')) return 'menor'
  return 'general'
}

export function IconoSeveridad({ severidad, size = 15 }: { severidad: string; size?: number }) {
  const nivel = nivelSeveridad(severidad)
  if (nivel === 'extrema') return <AlertOctagon size={size} aria-hidden="true" />
  if (nivel === 'severa') return <ShieldAlert size={size} aria-hidden="true" />
  if (nivel === 'menor') return <Info size={size} aria-hidden="true" />
  return <TriangleAlert size={size} aria-hidden="true" />
}

interface Props {
  alerta: Alerta
  onVerDetalle: (alerta: Alerta) => void
}

/** Tarjeta visual de alerta NWS con ilustración por evento, severidad accesible y vigencia local. */
export function AlertaCard({ alerta, onVerDetalle }: Props) {
  const detalle = detalleDeAlerta(alerta)
  const nivel = nivelSeveridad(alerta.severidad)
  const tituloTipo = detalle.tipoInfo?.corto ?? null

  return (
    <article
      className={`banner banner--alert banner--alerta-grid alerta-card alerta-card--${nivel}`}
      role="alert"
      aria-label={`Alerta: ${alerta.evento}`}
    >
      <div className="alerta-card__media">
        <AlertaIlustracion
          categoria={detalle.categoria}
          etiqueta={detalle.etiqueta}
          className="alerta-card__ilustracion"
          tamano="card"
          prefijoAlt="Miniatura de referencia"
        />
      </div>

      <div className="banner__body alerta-card__body">
        <div className="alerta-card__badges">
          <span className={`alerta-sev alerta-sev--${nivel}`}>
            <IconoSeveridad severidad={alerta.severidad} size={14} />
            <span>Severidad {alerta.severidad}</span>
          </span>
          {tituloTipo && <span className="alerta-pill alerta-pill--tipo">{tituloTipo}</span>}
          {alerta.urgencia && <span className="alerta-pill">Urgencia {alerta.urgencia}</span>}
          {alerta.certeza && <span className="alerta-pill">Certeza {alerta.certeza}</span>}
          {alerta.traduccionAutomatica && (
            <span className="alerta-pill alerta-pill--auto">
              <Languages size={13} aria-hidden="true" />
              <span>Traducido automáticamente</span>
            </span>
          )}
        </div>

        <h2 className="banner__title">{alerta.evento}</h2>
        <p className="banner__text">{alerta.titular}</p>
        {alerta.zona && <p className="banner__text alerta-card__zona">{alerta.zona}</p>}

        {alerta.traduccionFallida && (
          <p className="alerta-aviso-traduccion" role="status">
            <Info size={14} aria-hidden="true" />
            <span>Texto en inglés sin traducir por fallo temporal del traductor.</span>
          </p>
        )}

        <p className="banner__meta">
          <Clock size={16} aria-hidden="true" />
          <span>
            {alerta.inicio ? `Desde ${diaHoraDe(alerta.inicio)} · ` : ''}
            Vence {diaHoraDe(alerta.expira)}
            {alerta.zonaHorariaNws ? ` (NWS ${alerta.zonaHorariaNws})` : ''} · Fuente: {alerta.fuente}
          </span>
        </p>
      </div>

      <button
        type="button"
        className="banner__detalle-btn"
        aria-label={`Ver explicación y precauciones de ${alerta.evento}`}
        title="Ver explicación detallada, traducción e instrucciones"
        onClick={() => onVerDetalle(alerta)}
      >
        <TriangleAlert size={20} aria-hidden="true" />
        <span>Ver detalle</span>
      </button>
    </article>
  )
}
