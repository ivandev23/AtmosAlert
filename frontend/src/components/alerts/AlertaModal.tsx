import { useState } from 'react'
import { Clock, FileText, Info, Languages, MapPin, ShieldCheck } from 'lucide-react'
import type { Alerta, CategoriaAlerta, CategoriaCielo } from '../../types'
import { detalleDeAlerta, nivelSeveridad } from '../../lib/alertas'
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

function CuerpoOficial({ texto }: { texto: string }) {
  const bloques = texto
    .split(/\n{2,}/)
    .map((b) => b.trim())
    .filter(Boolean)

  if (bloques.length === 0) return null

  return (
    <div className="alerta-modal__oficial-lista">
      {bloques.map((bloque, idx) => {
        const coincidencia = /^•\s*([^:\n]{2,36}):\s*(.+)$/s.exec(bloque)
        if (coincidencia) {
          return (
            <div key={idx} className="alerta-modal__oficial-item">
              <span className="alerta-modal__oficial-etiqueta">{coincidencia[1]}</span>
              <p className="alerta-modal__oficial-texto">{coincidencia[2].trim()}</p>
            </div>
          )
        }
        return (
          <p key={idx} className="alerta-modal__oficial-texto">
            {bloque}
          </p>
        )
      })}
    </div>
  )
}

/** Ventana de detalle compartida entre el banner de alertas y «Mejor día». */
export function AlertaModal({ alerta, onCerrar }: Props) {
  const [claveOriginal, setClaveOriginal] = useState<string | null>(null)
  const claveAlerta = alerta ? `${alerta.id ?? alerta.evento}-${alerta.expira}` : null
  const mostrandoOriginal = claveAlerta !== null && claveOriginal === claveAlerta

  const detalle = alerta ? detalleDeAlerta(alerta) : null
  const nivel = alerta ? nivelSeveridad(alerta.severidad) : 'general'
  const esFria =
    detalle?.categoria === 'invierno' ||
    detalle?.categoria === 'inundacion' ||
    detalle?.categoria === 'costa'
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
      ancho={620}
      className="dialogo--vidrio"
      fondo={<Sky categoria={cielo} />}
    >
      {alerta && detalle && (
        <div className="alerta-modal">
          <div className="alerta-modal__barra">
            <div className="alerta-modal__badges">
              <span className={`alerta-sev alerta-sev--${nivel}`}>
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
            <div className="alerta-modal__medallon">
              <AlertaIlustracion categoria={detalle.categoria} etiqueta={detalle.etiqueta} tamano="modal" />
            </div>
            <div className="alerta-modal__bloque">
              <h3 className="alerta-modal__ceja">
                <Info size={14} aria-hidden="true" />
                <span>Qué significa</span>
              </h3>
              <p>{detalle.significado}</p>
            </div>
          </div>

          <div
            className={`alerta-modal__bloque alerta-modal__prevencion${
              esFria ? ' alerta-modal__prevencion--frio' : ''
            }`}
          >
            <h3 className="alerta-modal__ceja alerta-modal__ceja--accion">
              <ShieldCheck size={15} aria-hidden="true" />
              <span>Qué hacer · Cómo evitar el problema</span>
            </h3>
            <p>{recomendacionMostrada}</p>
          </div>

          {detalle.tipoInfo && (
            <div className="alerta-modal__bloque alerta-modal__tipo-box">
              <h3>Vigilancia vs. Aviso · {detalle.tipoInfo.titulo}</h3>
              <p>{detalle.tipoInfo.explicacion}</p>
            </div>
          )}

          <div className="alerta-modal__bloque alerta-modal__oficial">
            <h3 className="alerta-modal__ceja">
              <FileText size={14} aria-hidden="true" />
              <span>Descripción oficial · Qué está ocurriendo</span>
            </h3>
            <CuerpoOficial texto={descripcionMostrada} />
          </div>

          {alerta.zona && (
            <div className="alerta-modal__zonas">
              <MapPin size={14} aria-hidden="true" />
              <div>
                <h3>Zonas incluidas</h3>
                <p>{alerta.zona}</p>
              </div>
            </div>
          )}
        </div>
      )}
    </Dialogo>
  )
}
