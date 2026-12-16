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

function estiloCoincide(a: LimiteActividad, b: LimiteActividad): boolean {
  return (
    Math.round(a.lluviaMaximaPct) === Math.round(b.lluviaMaximaPct) &&
    Math.round(a.vientoMaximoKmh) === Math.round(b.vientoMaximoKmh) &&
    Math.abs(a.temperaturaMinimaC - b.temperaturaMinimaC) < 0.05 &&
    Math.abs(a.temperaturaMaximaC - b.temperaturaMaximaC) < 0.05 &&
    Math.round(a.uvMaximo) === Math.round(b.uvMaximo)
  )
}

function estiloActualDe(item: LimiteActividad, def: LimiteActividad): EstiloLimite | null {
  for (const est of ESTILOS) {
    if (estiloCoincide(item, conEstilo(def, est.id))) return est.id
  }
  return null
}

function etiquetaCampo(key: CampoLimite, valorC: number): string {
  switch (key) {
    case 'lluviaMaximaPct':
      if (valorC <= 15) return 'Solo días secos'
      if (valorC <= 35) return 'Llovizna leve'
      if (valorC <= 65) return 'Lluvia moderada'
      return 'Acepta bastante lluvia'
    case 'vientoMaximoKmh':
      if (valorC <= 15) return 'Calma'
      if (valorC <= 30) return 'Brisa moderada'
      if (valorC <= 45) return 'Viento fuerte'
      return 'Rachas intensas'
    case 'temperaturaMinimaC':
      if (valorC <= 5) return 'Acepta frío intenso'
      if (valorC <= 14) return 'Fresco'
      return 'Solo clima templado'
    case 'temperaturaMaximaC':
      if (valorC <= 22) return 'Suave'
      if (valorC <= 29) return 'Cálido'
      return 'Tolera bastante calor'
    case 'uvMaximo':
      if (valorC <= 2) return 'Bajo'
      if (valorC <= 5) return 'Moderado'
      if (valorC <= 7) return 'Alto'
      return 'Muy alto'
  }
}

export function EditorLimites({ valor, porDefecto, unidad, errores, onCambio }: Props) {
  const baseId = useId()
  // Guarda solo los textos editados para no recalcular ni alterar temperaturas °C no tocadas en °F.
  const [borradores, setBorradores] = useState<Record<string, string>>({})
  const [tabElegida, setTabElegida] = useState<ActividadId | null>(null)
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
      setTabElegida(act)
    } else {
      const restantes = valor.filter((v) => v.actividad !== act)
      onCambio(restantes)
      if (tabElegida === act) setTabElegida(restantes[0]?.actividad ?? null)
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

  const moverDeslizador = (act: ActividadId, campo: CampoLimite, numMostrado: number, esTemp: boolean) => {
    const clave = `${act}:${campo}`
    setBorradores((prev) => ({ ...prev, [clave]: String(numMostrado) }))
    const convertido = esTemp ? aCelsius(numMostrado, unidad) : numMostrado
    onCambio(valor.map((v) => (v.actividad === act ? { ...v, [campo]: convertido } : v)))
  }

  const textoMostrado = (item: LimiteActividad, campo: CampoLimite, esTemp: boolean): string => {
    const clave = `${item.actividad}:${campo}`
    if (clave in borradores) return borradores[clave]
    const crudo = item[campo]
    return String(esTemp ? redondear1(aUnidad(crudo, unidad)) : crudo)
  }

  const actividadesActivas = ACTIVIDADES.filter((a) => valor.some((v) => v.actividad === a.id))
  const tabEfectiva =
    tabElegida && actividadesActivas.some((a) => a.id === tabElegida)
      ? tabElegida
      : (actividadesActivas[0]?.id ?? null)
  const idx = tabEfectiva ? valor.findIndex((v) => v.actividad === tabEfectiva) : -1
  const item = idx >= 0 ? valor[idx] : null
  const infoAct = item ? ACTIVIDADES.find((a) => a.id === item.actividad) : null
  const estiloActivo = item ? estiloActualDe(item, defectoDe(item.actividad)) : null

  const campos: {
    key: CampoLimite
    emoji: string
    label: string
    min: number
    max: number
    step: number
    esTemp: boolean
  }[] = [
    { key: 'lluviaMaximaPct', emoji: '🌧️', label: 'Lluvia máxima (%)', min: 0, max: 100, step: 5, esTemp: false },
    { key: 'vientoMaximoKmh', emoji: '💨', label: 'Viento máximo (km/h)', min: 5, max: 80, step: 5, esTemp: false },
    { key: 'temperaturaMinimaC', emoji: '🥶', label: `Temperatura mínima (${sufijo})`, min: -10, max: 35, step: 1, esTemp: true },
    { key: 'temperaturaMaximaC', emoji: '🥵', label: `Temperatura máxima (${sufijo})`, min: 5, max: 45, step: 1, esTemp: true },
    { key: 'uvMaximo', emoji: '☀️', label: 'Índice UV máximo', min: 1, max: 11, step: 1, esTemp: false },
  ]

  return (
    <fieldset className="limites">
      <div className="limites__head">
        <legend className="field__label">2. Tus actividades y límites</legend>
        <span className="limites__contador">
          {actividadesActivas.length} {actividadesActivas.length === 1 ? 'seleccionada' : 'seleccionadas'}
        </span>
      </div>
      <p className="field__hint">
        Elige qué haces en este lugar. Si el clima supera tus topes, «Mejor día» te avisará.
      </p>
      {listaError && <span className="field__error">{listaError}</span>}

      <div className="limites__chips">
        {ACTIVIDADES.map((act) => {
          const activa = valor.some((v) => v.actividad === act.id)
          const checkId = `${baseId}-${act.id}-activo`
          return (
            <div
              key={act.id}
              className={`limites__chip${activa ? ' limites__chip--activa' : ''}`}
            >
              <input
                id={checkId}
                type="checkbox"
                checked={activa}
                onChange={(e) => alternar(act.id, e.target.checked)}
              />
              <span aria-hidden="true">{EMOJI_ACTIVIDAD[act.id]}</span>
              <label htmlFor={checkId}>{act.label}</label>
            </div>
          )
        })}
      </div>

      {actividadesActivas.length === 0 && (
        <p className="limites__vacio">
          <span aria-hidden="true">👆 </span>Marca al menos una actividad arriba para ajustar sus topes de clima.
        </p>
      )}

      {actividadesActivas.length > 1 && (
        <div className="limites__tabs" role="tablist" aria-label="Configurar límites por actividad">
          {actividadesActivas.map((a) => (
            <button
              key={a.id}
              type="button"
              role="tab"
              aria-selected={a.id === tabEfectiva}
              className={`tab limites__tab${a.id === tabEfectiva ? ' limites__tab--activa' : ''}`}
              onClick={() => setTabElegida(a.id)}
            >
              <span aria-hidden="true">{EMOJI_ACTIVIDAD[a.id]}</span> {a.label}
            </button>
          ))}
        </div>
      )}

      {item && infoAct && (
        <div className="limites__panel">
          <div className="limites__panel-top">
            <strong className="limites__panel-titulo">
              <span aria-hidden="true">{EMOJI_ACTIVIDAD[item.actividad]} </span>
              {infoAct.label}
              {estiloActivo === null && <span className="limites__badge-custom">Personalizado</span>}
            </strong>
            <button
              type="button"
              className="btn btn--soft limites__reset"
              onClick={() => aplicarEstilo(item.actividad, 'estandar')}
            >
              <RotateCcw size={15} aria-hidden="true" /> Restablecer valores
            </button>
          </div>

          <div className="limites__estilos" role="group" aria-label={`Estilo rápido para ${infoAct.label}`}>
            <span className="limites__estilos-label">Estilo rápido:</span>
            {ESTILOS.map((est) => (
              <button
                key={est.id}
                type="button"
                aria-pressed={estiloActivo === est.id}
                className={`btn btn--soft limites__estilo-btn${estiloActivo === est.id ? ' limites__estilo-btn--activo' : ''}`}
                title={est.titulo}
                onClick={() => aplicarEstilo(item.actividad, est.id)}
              >
                <span aria-hidden="true">{est.emoji}</span> {est.label}
              </button>
            ))}
          </div>

          <div className="limites__campos">
            {campos.map(({ key, emoji, label, min, max, step, esTemp }) => {
              const inputId = `${baseId}-${item.actividad}-${key}`
              const errCampo = errores[`actividades[${idx}].${key}`]?.[0]
              const valorMin = esTemp ? Math.round(aUnidad(min, unidad)) : min
              const valorMax = esTemp ? Math.round(aUnidad(max, unidad)) : max
              const crudo = item[key]
              const valorMostrado = esTemp ? redondear1(aUnidad(crudo, unidad)) : crudo

              return (
                <div key={key} className="field limites__campo">
                  <div className="limites__campo-head">
                    <label htmlFor={inputId} className="field__label">
                      <span aria-hidden="true">{emoji} </span>{label}
                    </label>
                    <span className="limites__nivel">{etiquetaCampo(key, crudo)}</span>
                  </div>
                  <div className="limites__controles">
                    <input
                      type="range"
                      aria-hidden="true"
                      tabIndex={-1}
                      className="limites__slider"
                      min={valorMin}
                      max={valorMax}
                      step={step}
                      value={acotar(valorMostrado, valorMin, valorMax)}
                      onChange={(e) => moverDeslizador(item.actividad, key, Number(e.target.value), esTemp)}
                    />
                    <div className="field__control limites__num">
                      <input
                        id={inputId}
                        type="number"
                        step={step}
                        value={textoMostrado(item, key, esTemp)}
                        onChange={(e) => actualizarCampo(item.actividad, key, e.target.value, esTemp)}
                        aria-invalid={errCampo ? true : undefined}
                        aria-describedby={errCampo ? `${inputId}-err` : undefined}
                      />
                    </div>
                  </div>
                  {errCampo && <span id={`${inputId}-err`} className="field__error">{errCampo}</span>}
                </div>
              )
            })}
          </div>

          <p className="limites__resumen">
            <span aria-hidden="true">💡 </span>Te avisaremos si llueve más de {item.lluviaMaximaPct}%, hay viento mayor a{' '}
            {item.vientoMaximoKmh} km/h, UV mayor a {item.uvMaximo} o la temperatura sale de{' '}
            {redondear1(aUnidad(item.temperaturaMinimaC, unidad))} {sufijo} a{' '}
            {redondear1(aUnidad(item.temperaturaMaximaC, unidad))} {sufijo}.
          </p>
        </div>
      )}
    </fieldset>
  )
}
