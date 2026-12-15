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

const EMOJI_ACTIVIDAD: Record<ActividadId, string> = {
  correr: '🏃',
  moto: '🏍️',
  picnic: '🧺',
  viaje: '🚗',
  ciclismo: '🚴',
  playa: '🏖️',
  senderismo: '🥾',
}

const ESTILOS: { id: EstiloLimite; emoji: string; label: string; titulo: string }[] = [
  { id: 'exigente', emoji: '🎯', label: 'Exigente', titulo: 'Prefiero condiciones casi perfectas' },
  { id: 'estandar', emoji: '⚖️', label: 'Estándar', titulo: 'Valores recomendados para la actividad' },
  { id: 'flexible', emoji: '🌦️', label: 'Flexible', titulo: 'Tolero algo de lluvia, viento o calor' },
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

  const campos: { key: CampoLimite; emoji: string; label: string; pista: string; step: number; esTemp: boolean }[] = [
    { key: 'lluviaMaximaPct', emoji: '🌧️', label: 'Lluvia máxima (%)', pista: '¿Cuánta probabilidad de lluvia aceptas?', step: 5, esTemp: false },
    { key: 'vientoMaximoKmh', emoji: '💨', label: 'Viento máximo (km/h)', pista: '¿Qué viento máximo toleras sin molestia?', step: 5, esTemp: false },
    { key: 'temperaturaMinimaC', emoji: '🥶', label: `Temperatura mínima (${sufijo})`, pista: '¿Por debajo de qué temperatura sientes frío?', step: 1, esTemp: true },
    { key: 'temperaturaMaximaC', emoji: '🥵', label: `Temperatura máxima (${sufijo})`, pista: '¿Por encima de qué temperatura sientes calor?', step: 1, esTemp: true },
    { key: 'uvMaximo', emoji: '☀️', label: 'Índice UV máximo', pista: '¿Desde qué nivel de sol prefieres cuidarte?', step: 1, esTemp: false },
  ]

  return (
    <fieldset className="limites">
      <legend className="field__label">Actividades y límites</legend>
      <p className="field__hint">
        Marca tus actividades favoritas. Elige un estilo rápido o ajusta los topes: cuando el pronóstico los supere, «Mejor día» te avisará.
      </p>
      {listaError && <span className="field__error">{listaError}</span>}

      {ACTIVIDADES.map((act) => {
        const idx = valor.findIndex((v) => v.actividad === act.id)
        const item = idx >= 0 ? valor[idx] : null
        const activa = item !== null
        const checkId = `${baseId}-${act.id}-activo`

        return (
          <div key={act.id} className={`limites__actividad${activa ? ' limites__actividad--activa' : ''}`}>
            <div className="limites__interruptor">
              <input
                id={checkId}
                type="checkbox"
                checked={activa}
                onChange={(e) => alternar(act.id, e.target.checked)}
              />
              <span aria-hidden="true">{EMOJI_ACTIVIDAD[act.id]}</span>
              <label htmlFor={checkId}>{act.label}</label>
            </div>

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
                      <span aria-hidden="true">{est.emoji}</span> {est.label}
                    </button>
                  ))}
                </div>
                <div className="limites__campos">
                  {campos.map(({ key, emoji, label, pista, step, esTemp }) => {
                    const inputId = `${baseId}-${act.id}-${key}`
                    const errCampo = errores[`actividades[${idx}].${key}`]?.[0]
                    return (
                      <div key={key} className="field">
                        <label htmlFor={inputId} className="field__label">
                          <span aria-hidden="true">{emoji} </span>{label}
                        </label>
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
                  <span aria-hidden="true">💡 </span>Te avisaremos si llueve más de {item.lluviaMaximaPct}%, hay viento mayor a {item.vientoMaximoKmh} km/h,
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
