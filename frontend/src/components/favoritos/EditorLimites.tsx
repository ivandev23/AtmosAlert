import { useId, useState } from 'react'
import { RotateCcw } from 'lucide-react'
import type { ActividadId, LimiteActividad, Unidad } from '../../types'
import { ACTIVIDADES } from '../../lib/cities'
import { aCelsius, aUnidad, simboloUnidad } from '../../lib/temperatura'

interface Props {
  valor: LimiteActividad[]
  porDefecto: LimiteActividad[]
  unidad: Unidad
  errores: Record<string, string[]>
  onCambio: (v: LimiteActividad[]) => void
}

type CampoLimite =
  | 'lluviaMaximaPct'
  | 'vientoMaximoKmh'
  | 'temperaturaMinimaC'
  | 'temperaturaMaximaC'
  | 'uvMaximo'

const redondear1 = (n: number) => Math.round(n * 10) / 10
const acotar = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v))

type EstiloLimite = 'exigente' | 'estandar' | 'flexible'

const ESTILOS: { id: EstiloLimite; label: string; titulo: string }[] = [
  { id: 'exigente', label: 'Exigente', titulo: 'Menos tolerancia a lluvia, viento o calor/frío' },
  { id: 'estandar', label: 'Estándar', titulo: 'Valores recomendados para la actividad' },
  { id: 'flexible', label: 'Flexible', titulo: 'Mayor tolerancia a condiciones cambiantes' },
]

function conEstilo(def: LimiteActividad, estilo: EstiloLimite): LimiteActividad {
  if (estilo === 'estandar') return { ...def }
  const deltaLluvia = estilo === 'exigente' ? -10 : 15
  const deltaViento = estilo === 'exigente' ? -5 : 10
  const deltaTemp = estilo === 'exigente' ? 2 : -4
  const deltaUv = estilo === 'exigente' ? -1 : 2
  const tempMin = redondear1(acotar(def.temperaturaMinimaC + deltaTemp, -20, 40))
  const tempMax = redondear1(acotar(def.temperaturaMaximaC - deltaTemp, tempMin + 2, 50))
  return {
    ...def,
    lluviaMaximaPct: Math.round(acotar(def.lluviaMaximaPct + deltaLluvia, 0, 100)),
    vientoMaximoKmh: Math.round(acotar(def.vientoMaximoKmh + deltaViento, 5, 100)),
    temperaturaMinimaC: tempMin,
    temperaturaMaximaC: tempMax,
    uvMaximo: Math.round(acotar(def.uvMaximo + deltaUv, 1, 12)),
  }
}

export function EditorLimites({ valor, porDefecto, unidad, errores, onCambio }: Props) {
  const baseId = useId()
  // Guarda solo los textos editados para no recalcular ni alterar temperaturas °C no tocadas en °F.
  const [borradores, setBorradores] = useState<Record<string, string>>({})
  const sufijo = simboloUnidad(unidad)
  const listaError = errores.actividades?.[0]

  const defectoDe = (id: ActividadId): LimiteActividad =>
    porDefecto.find((p) => p.actividad === id) ?? {
      actividad: id,
      lluviaMaximaPct: 25,
      vientoMaximoKmh: 25,
      temperaturaMinimaC: 10,
      temperaturaMaximaC: 28,
      uvMaximo: 7,
    }

  const limpiarBorradoresDe = (act: ActividadId) => {
    setBorradores((prev) => {
      const next = { ...prev }
      for (const k of Object.keys(next)) {
        if (k.startsWith(`${act}:`)) delete next[k]
      }
      return next
    })
  }

  const alternar = (act: ActividadId, activo: boolean) => {
    limpiarBorradoresDe(act)
    if (activo) {
      onCambio([...valor, { ...defectoDe(act) }])
    } else {
      onCambio(valor.filter((v) => v.actividad !== act))
    }
  }

  const aplicarEstilo = (act: ActividadId, estilo: EstiloLimite) => {
    limpiarBorradoresDe(act)
    const ajustado = conEstilo(defectoDe(act), estilo)
    onCambio(valor.map((v) => (v.actividad === act ? ajustado : v)))
  }

  const actualizarCampo = (act: ActividadId, campo: CampoLimite, texto: string, esTemp: boolean) => {
    const clave = `${act}:${campo}`
    setBorradores((prev) => ({ ...prev, [clave]: texto }))

    const num = Number(texto)
    if (texto.trim() === '' || Number.isNaN(num)) return

    const convertido = esTemp ? aCelsius(num, unidad) : num
    onCambio(valor.map((v) => (v.actividad === act ? { ...v, [campo]: convertido } : v)))
  }

  const textoMostrado = (item: LimiteActividad, campo: CampoLimite, esTemp: boolean): string => {
    const clave = `${item.actividad}:${campo}`
    if (clave in borradores) return borradores[clave]
    const crudo = item[campo]
    return String(esTemp ? redondear1(aUnidad(crudo, unidad)) : crudo)
  }

  const campos: { key: CampoLimite; label: string; pista: string; step: number; esTemp: boolean }[] = [
    { key: 'lluviaMaximaPct', label: 'Lluvia máxima (%)', pista: 'Encima de esto avisará lluvia', step: 5, esTemp: false },
    { key: 'vientoMaximoKmh', label: 'Viento máximo (km/h)', pista: 'Ráfaga máxima tolerable', step: 5, esTemp: false },
    { key: 'temperaturaMinimaC', label: `Temperatura mínima (${sufijo})`, pista: 'Debajo de esto marca frío', step: 1, esTemp: true },
    { key: 'temperaturaMaximaC', label: `Temperatura máxima (${sufijo})`, pista: 'Encima de esto marca calor', step: 1, esTemp: true },
    { key: 'uvMaximo', label: 'Índice UV máximo', pista: 'Desde aquí conviene protegerse', step: 1, esTemp: false },
  ]

  return (
    <fieldset className="limites">
      <legend className="field__label">Actividades y límites</legend>
      <p className="field__hint">
        Activa las actividades que te gustan y elige un estilo rápido o ajusta los topes. Si un día supera cualquiera de estos valores, bajará su puntaje en «Mejor día».
      </p>
      {listaError && <span className="field__error">{listaError}</span>}

      {ACTIVIDADES.map((act) => {
        const idx = valor.findIndex((v) => v.actividad === act.id)
        const item = idx >= 0 ? valor[idx] : null
        const activa = item !== null

        return (
          <div key={act.id} className={`limites__actividad${activa ? ' limites__actividad--activa' : ''}`}>
            <label className="limites__interruptor">
              <input
                type="checkbox"
                checked={activa}
                onChange={(e) => alternar(act.id, e.target.checked)}
              />
              <span>{act.label}</span>
            </label>

            {item && (
              <>
                <div className="limites__estilos" role="group" aria-label={`Estilo rápido para ${act.label}`}>
                  <span className="limites__estilos-label">Estilo rápido:</span>
                  {ESTILOS.map((est) => (
                    <button
                      key={est.id}
                      type="button"
                      className="btn btn--soft limites__estilo-btn"
                      title={est.titulo}
                      onClick={() => aplicarEstilo(act.id, est.id)}
                    >
                      {est.label}
                    </button>
                  ))}
                </div>
                <div className="limites__campos">
                  {campos.map(({ key, label, pista, step, esTemp }) => {
                    const inputId = `${baseId}-${act.id}-${key}`
                    const errCampo = errores[`actividades[${idx}].${key}`]?.[0]
                    return (
                      <div key={key} className="field">
                        <label htmlFor={inputId} className="field__label">{label}</label>
                        <div className="field__control">
                          <input
                            id={inputId}
                            type="number"
                            step={step}
                            value={textoMostrado(item, key, esTemp)}
                            onChange={(e) => actualizarCampo(act.id, key, e.target.value, esTemp)}
                            aria-invalid={errCampo ? true : undefined}
                            aria-describedby={errCampo ? `${inputId}-err` : undefined}
                          />
                        </div>
                        <span className="limites__pista">{pista}</span>
                        {errCampo && <span id={`${inputId}-err`} className="field__error">{errCampo}</span>}
                      </div>
                    )
                  })}
                </div>
                <p className="limites__resumen">
                  Te avisaremos si llueve más de {item.lluviaMaximaPct}%, hay viento mayor a {item.vientoMaximoKmh} km/h,
                  UV mayor a {item.uvMaximo} o la temperatura sale de{' '}
                  {redondear1(aUnidad(item.temperaturaMinimaC, unidad))} {sufijo} a{' '}
                  {redondear1(aUnidad(item.temperaturaMaximaC, unidad))} {sufijo}.
                </p>
                <button
                  type="button"
                  className="btn btn--soft limites__reset"
                  onClick={() => aplicarEstilo(act.id, 'estandar')}
                >
                  <RotateCcw size={16} aria-hidden="true" /> Restablecer valores
                </button>
              </>
            )}
          </div>
        )
      })}
    </fieldset>
  )
}
