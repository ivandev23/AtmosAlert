import type { Alerta, CategoriaAlerta, CategoriaCielo } from '../../types'
import { detalleDeAlerta } from '../../lib/alertas'
import { diaHoraDe } from '../../lib/format'
import { Sky } from '../hero/Sky'
import { Dialogo } from '../ui/Dialogo'
import { AlertaIlustracion } from './AlertaIlustracion'

const CIELO_POR_ALERTA: Record<CategoriaAlerta, CategoriaCielo> = {
  inundacion: 'lluvia',
  tornado: 'tormenta',
  tormenta: 'tormenta',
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
  const detalle = alerta ? detalleDeAlerta(alerta) : null
  const esInvernal = detalle?.categoria === 'invierno'
  const cielo = detalle ? CIELO_POR_ALERTA[detalle.categoria] : 'parcial'

  return (
    <Dialogo
      abierto={alerta !== null}
      titulo={alerta?.evento ?? ''}
      onCerrar={onCerrar}
      ancho={540}
      className="dialogo--vidrio"
      fondo={<Sky categoria={cielo} />}
    >
      {alerta && detalle && (
        <div className="alerta-modal">
          <p className="alerta-modal__meta">
            <span>Severidad {alerta.severidad}</span>
            {alerta.expira && <span>· Vence {diaHoraDe(alerta.expira)}</span>}
            {alerta.fuente && <span>· {alerta.fuente}</span>}
          </p>

          <div className="alerta-modal__hero">
            <AlertaIlustracion categoria={detalle.categoria} etiqueta={detalle.etiqueta} />
            <div className="alerta-modal__bloque">
              <h3>Qué está ocurriendo</h3>
              <p>{detalle.descripcion}</p>
            </div>
          </div>

          <div className={`alerta-modal__bloque alerta-modal__prevencion${esInvernal ? ' alerta-modal__prevencion--frio' : ''}`}>
            <h3>Cómo evitar el problema</h3>
            <p>{detalle.recomendacion}</p>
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
