import { useState } from 'react'
import { Clock, Info, Languages } from 'lucide-react'
import type { Alerta, CategoriaAlerta, CategoriaCielo } from '../../types'
import { detalleDeAlerta } from '../../lib/alertas'
import { diaHoraDe } from '../../lib/format'
import { Sky } from '../hero/Sky'
import { Dialogo } from '../ui/Dialogo'
import { IconoSeveridad } from './AlertaCard'
import { AlertaIlustracion } from './AlertaIlustracion'

const CIELO_POR_ALERTA: Record<CategoriaAlerta, CategoriaCielo> = {
  inundacion: 'lluvia',
  tornado: 'tormenta',
  tormenta: 'tormenta',
  ciclon: 'tormenta',
  invierno: 'nieve',
  viento: 'nublado',
  calor: 'despejado',
  niebla: 'nublado',
  incendio: 'despejado',
  costa: 'parcial',
  aire: 'nublado',
  general: 'tormenta',
}

interface Props {
  alerta: Alerta | null
  onCerrar: () => void
}

/** Ventana de detalle compartida entre el banner de alertas y «Mejor día». */
export function AlertaModal({ alerta, onCerrar }: Props) {
  const [claveOriginal, setClaveOriginal] = useState<string | null>(null)
  const claveAlerta = alerta ? `${alerta.id ?? alerta.evento}-${alerta.expira}` : null
  const mostrandoOriginal = claveAlerta !== null && claveOriginal === claveAlerta

  const detalle = alerta ? detalleDeAlerta(alerta) : null
  const esInvernal = detalle?.categoria === 'invierno'
  const cielo = detalle ? CIELO_POR_ALERTA[detalle.categoria] : 'parcial'

  const tieneOriginal = Boolean(
    alerta &&
      (alerta.eventoOriginal ||
        alerta.descripcionOriginal ||
        alerta.instruccionOriginal ||
        alerta.titularOriginal),
  )

  const tituloMostrado = alerta
    ? mostrandoOriginal && alerta.eventoOriginal
      ? alerta.eventoOriginal
      : alerta.evento
    : ''

  const descripcionMostrada = alerta && detalle
    ? mostrandoOriginal
      ? alerta.descripcionOriginal || alerta.titularOriginal || detalle.descripcion
      : detalle.descripcion
    : ''

  const recomendacionMostrada = alerta && detalle
    ? mostrandoOriginal
      ? alerta.instruccionOriginal || detalle.recomendacion
      : detalle.recomendacion
    : ''

  return (
    <Dialogo
      abierto={alerta !== null}
      titulo={tituloMostrado}
      onCerrar={onCerrar}
      ancho={600}
      className="dialogo--vidrio"
      fondo={<Sky categoria={cielo} />}
    >
      {alerta && detalle && (
        <div className="alerta-modal">
          <div className="alerta-modal__barra">
            <div className="alerta-modal__badges">
              <span className="alerta-sev alerta-sev--general">
                <IconoSeveridad severidad={alerta.severidad} size={14} />
                <span>Severidad {alerta.severidad}</span>
              </span>
              {alerta.urgencia && <span className="alerta-pill">Urgencia {alerta.urgencia}</span>}
              {alerta.certeza && <span className="alerta-pill">Certeza {alerta.certeza}</span>}
              {alerta.traduccionAutomatica && (
                <span className="alerta-pill alerta-pill--auto">
                  <Languages size={13} aria-hidden="true" />
                  <span>Traducido automáticamente</span>
                </span>
              )}
            </div>

            {tieneOriginal && (
              <button
                type="button"
                className="alerta-modal__idioma-btn"
                onClick={() =>
                  setClaveOriginal(mostrandoOriginal ? null : claveAlerta)
                }
              >
                <Languages size={15} aria-hidden="true" />
                <span>{mostrandoOriginal ? 'Ver en español' : 'Ver original en inglés'}</span>
              </button>
            )}
          </div>

          <p className="alerta-modal__meta">
            <Clock size={14} aria-hidden="true" />
            {alerta.inicio && <span>Desde {diaHoraDe(alerta.inicio)} · </span>}
            {alerta.expira && <span>Vence {diaHoraDe(alerta.expira)}</span>}
            {alerta.zonaHorariaNws && <span> (NWS {alerta.zonaHorariaNws})</span>}
            {alerta.fuente && <span> · {alerta.fuente}</span>}
          </p>

          {alerta.traduccionFallida && (
            <p className="alerta-aviso-traduccion" role="status">
              <Info size={15} aria-hidden="true" />
              <span>No se pudo traducir automáticamente; se muestra el texto original en inglés.</span>
            </p>
          )}

          <div className="alerta-modal__hero">
            <AlertaIlustracion categoria={detalle.categoria} etiqueta={detalle.etiqueta} tamano="modal" />
            <div className="alerta-modal__bloque">
              <h3>Qué significa</h3>
              <p>{detalle.significado}</p>
            </div>
          </div>

          {detalle.tipoInfo && (
            <div className="alerta-modal__bloque alerta-modal__tipo-box">
              <h3>Vigilancia vs. Aviso · {detalle.tipoInfo.titulo}</h3>
              <p>{detalle.tipoInfo.explicacion}</p>
            </div>
          )}

          <div className="alerta-modal__bloque alerta-modal__oficial">
            <h3>Descripción oficial · Qué está ocurriendo</h3>
            <p>{descripcionMostrada}</p>
          </div>

          <div
            className={`alerta-modal__bloque alerta-modal__prevencion${
              esInvernal ? ' alerta-modal__prevencion--frio' : ''
            }`}
          >
            <h3>Qué hacer · Cómo evitar el problema</h3>
            <p>{recomendacionMostrada}</p>
          </div>

          {alerta.zona && (
            <div className="alerta-modal__bloque">
              <h3>Zonas incluidas</h3>
              <p>{alerta.zona}</p>
            </div>
          )}
        </div>
      )}
    </Dialogo>
  )
}
