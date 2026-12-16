import { useId, useState, type ReactNode } from 'react'
import { CloudRain, RotateCcw, Sun, ThermometerSnowflake, ThermometerSun, Wind } from 'lucide-react'
import type { ActividadId, LimiteActividad, Unidad } from '../../types'
import { ACTIVIDADES } from '../../lib/cities'
import { aCelsius, aUnidad, simboloUnidad } from '../../lib/temperatura'
import { LimiteControl } from './LimiteControl'

interface Props {
  valor: LimiteActividad[]
  porDefecto: LimiteActividad[]
  unidad: Unidad
  errores: Record<string, string[]>
  onCambio: (v: LimiteActividad[]) => void
  /** Línea opcional de vista previa semanal para la actividad activa en pantalla. */
  renderResumenExtra?: (actividad: LimiteActividad) => ReactNode
}

type CampoLimite =
  | 'lluviaMaximaPct'
  | 'vientoMaximoKmh'
  | 'temperaturaMinimaC'
  | 'temperaturaMaximaC'
  | 'uvMaximo'

const redondear1 = (n: number) => Math.round(n * 10) / 10
const acotar = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v))

type EstiloPreset = 'exigente' | 'estandar' | 'flexible'
type EstiloEstado = EstiloPreset | 'personalizado'

const EMOJI_ACTIVIDAD: Record<ActividadId, string> = {
  correr: '🏃',
  moto: '🏍️',
  picnic: '🧺',
  viaje: '🚗',
  ciclismo: '🚴',
  playa: '🏖️',
  senderismo: '🥾',
}

const ESTILOS: { id: EstiloPreset; titulo: string; ayuda: string }[] = [
  { id: 'exigente', titulo: 'Exigente', ayuda: 'Solo días casi perfectos' },
  { id: 'estandar', titulo: 'Equilibrado', ayuda: 'Lo habitual: un poco de margen' },
  { id: 'flexible', titulo: 'Flexible', ayuda: 'Salgo casi con cualquier clima' },
]

function conEstilo(def: LimiteActividad, estilo: EstiloPreset): LimiteActividad {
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

function estiloActualDe(item: LimiteActividad, def: LimiteActividad): EstiloEstado {
  for (const est of ESTILOS) {
    if (estiloCoincide(item, conEstilo(def, est.id))) return est.id
  }
  return 'personalizado'
}

function etiquetaCampo(key: CampoLimite, valorC: number): string {
  switch (key) {
    case 'lluviaMaximaPct':
      if (valorC <= 15) return 'Casi sin lluvia'
      if (valorC <= 35) return 'Llovizna leve'
      if (valorC <= 65) return 'Lluvia moderada'
      return 'Acepta lluvia fuerte'
    case 'vientoMaximoKmh':
      if (valorC <= 15) return 'Calma'
      if (valorC <= 30) return 'Brisa moderada'
      if (valorC <= 45) return 'Viento fuerte'
      return 'Rachas intensas'
    case 'temperaturaMinimaC':
      if (valorC <= 5) return 'Frío intenso'
      if (valorC <= 14) return 'Fresco'
      return 'Templado'
    case 'temperaturaMaximaC':
      if (valorC <= 22) return 'Suave'
      if (valorC <= 29) return 'Cálido'
      return 'Caluroso'
    case 'uvMaximo':
      if (valorC <= 2) return 'Bajo'
      if (valorC <= 5) return 'Moderado'
      if (valorC <= 7) return 'Alto'
      return 'Muy alto'
  }
}

export function EditorLimites({ valor, porDefecto, unidad, errores, onCambio, renderResumenExtra }: Props) {
  const baseId = useId()
  const [tabElegida, setTabElegida] = useState<ActividadId | null>(null)
  const [abiertosPorAct, setAbiertosPorAct] = useState<Partial<Record<ActividadId, boolean>>>({})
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

  const alternar = (act: ActividadId, activo: boolean) => {
    if (activo) {
      onCambio([...valor, { ...defectoDe(act) }])
      setTabElegida(act)
    } else {
      const restantes = valor.filter((v) => v.actividad !== act)
      onCambio(restantes)
      if (tabElegida === act) setTabElegida(restantes[0]?.actividad ?? null)
    }
  }

  const aplicarEstilo = (act: ActividadId, estilo: EstiloPreset) => {
    const ajustado = conEstilo(defectoDe(act), estilo)
    onCambio(valor.map((v) => (v.actividad === act ? ajustado : v)))
  }

  const cambiarLimite = (act: ActividadId, campo: CampoLimite, valorMostrado: number, esTemp: boolean) => {
    const convertido = esTemp ? aCelsius(valorMostrado, unidad) : valorMostrado
    onCambio(valor.map((v) => (v.actividad === act ? { ...v, [campo]: convertido } : v)))
  }

  const actividadesActivas = ACTIVIDADES.filter((a) => valor.some((v) => v.actividad === a.id))
  const tabEfectiva =
    tabElegida && actividadesActivas.some((a) => a.id === tabElegida)
      ? tabElegida
      : (actividadesActivas[0]?.id ?? null)
  const idx = tabEfectiva ? valor.findIndex((v) => v.actividad === tabEfectiva) : -1
  const item = idx >= 0 ? valor[idx] : null
  const infoAct = item ? ACTIVIDADES.find((a) => a.id === item.actividad) : null
  const estiloActual = item ? estiloActualDe(item, defectoDe(item.actividad)) : 'estandar'

  const hayErrorAct =
    idx >= 0 && Object.keys(errores).some((k) => k.startsWith(`actividades[${idx}].`))
  const abierto = item
    ? (abiertosPorAct[item.actividad] ?? (estiloActual === 'personalizado' || hayErrorAct))
    : false

  const fmtT = (c: number) => `${redondear1(aUnidad(c, unidad))} ${sufijo}`
  const minMostrado = item ? Math.round(aUnidad(item.temperaturaMinimaC, unidad)) : 0
  const maxMostrado = item ? Math.round(aUnidad(item.temperaturaMaximaC, unidad)) : 25
  const rangoTempMin = Math.round(aUnidad(-20, unidad))
  const rangoTempMax = Math.round(aUnidad(45, unidad))

  const resumen =
    item && infoAct
      ? `Te marcaremos como buen día para ${infoAct.label.toLowerCase()} cuando haga entre ${fmtT(item.temperaturaMinimaC)} y ${fmtT(item.temperaturaMaximaC)}, ` +
        `la lluvia no pase de ${Math.round(item.lluviaMaximaPct)} %, el viento no supere ${Math.round(item.vientoMaximoKmh)} km/h y el índice UV no pase de ${Math.round(item.uvMaximo)}.`
      : ''

  return (
    <fieldset className="limites">
      <div className="limites__head">
        <legend className="field__label">Tus actividades y límites</legend>
        <span className="limites__contador">
          {actividadesActivas.length} {actividadesActivas.length === 1 ? 'seleccionada' : 'seleccionadas'}
        </span>
      </div>
      <p className="field__hint">
        Elige qué haces aquí. Si el clima pasa de estos límites, ese día te lo marcaremos con precaución.
      </p>
      {listaError && <span className="field__error">{listaError}</span>}

      <div className="limites__chips">
        {ACTIVIDADES.map((act) => {
          const activa = valor.some((v) => v.actividad === act.id)
          const checkId = `${baseId}-${act.id}-activo`
          return (
            <div key={act.id} className={`limites__chip${activa ? ' limites__chip--activa' : ''}`}>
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
          <span aria-hidden="true">👆 </span>Marca al menos una actividad arriba para definir sus límites de clima.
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
        <section className="panel-actividad" aria-label={`Límites para ${infoAct.label}`}>
          <p className="panel__resumen" aria-live="polite">{resumen}</p>
          {renderResumenExtra?.(item)}

          <fieldset className="estilos">
            <legend>¿Qué tan exigente eres con el clima?</legend>
            {ESTILOS.map((e) => (
              <label key={e.id} className={`estilo${estiloActual === e.id ? ' estilo--activo' : ''}`}>
                <input
                  type="radio"
                  name={`${baseId}-estilo-${item.actividad}`}
                  checked={estiloActual === e.id}
                  onChange={() => aplicarEstilo(item.actividad, e.id)}
                />
                <strong>{e.titulo}</strong>
                <span>{e.ayuda}</span>
              </label>
            ))}
          </fieldset>

          <details
            className="ajuste"
            open={abierto}
            onToggle={(ev) => {
              const nextOpen = ev.currentTarget.open
              setAbiertosPorAct((prev) => ({ ...prev, [item.actividad]: nextOpen }))
            }}
          >
            <summary>Ajustar a mi gusto{estiloActual === 'personalizado' && ' · personalizado'}</summary>
            <div className="limites__lista">
              <LimiteControl
                id={`${baseId}-${item.actividad}-lluvia`}
                icono={<CloudRain size={18} />}
                titulo="¿Cuánta lluvia aceptas?"
                prefijo="hasta"
                valor={Math.round(item.lluviaMaximaPct)}
                min={0}
                max={100}
                paso={5}
                unidad="%"
                nivel={etiquetaCampo('lluviaMaximaPct', item.lluviaMaximaPct)}
                onCambio={(v) => cambiarLimite(item.actividad, 'lluviaMaximaPct', v, false)}
              />
              {errores[`actividades[${idx}].lluviaMaximaPct`]?.[0] && (
                <span className="field__error">{errores[`actividades[${idx}].lluviaMaximaPct`][0]}</span>
              )}

              <LimiteControl
                id={`${baseId}-${item.actividad}-viento`}
                icono={<Wind size={18} />}
                titulo="¿Cuánto viento aguantas?"
                prefijo="hasta"
                valor={Math.round(item.vientoMaximoKmh)}
                min={5}
                max={80}
                paso={5}
                unidad="km/h"
                nivel={etiquetaCampo('vientoMaximoKmh', item.vientoMaximoKmh)}
                onCambio={(v) => cambiarLimite(item.actividad, 'vientoMaximoKmh', v, false)}
              />
              {errores[`actividades[${idx}].vientoMaximoKmh`]?.[0] && (
                <span className="field__error">{errores[`actividades[${idx}].vientoMaximoKmh`][0]}</span>
              )}

              <LimiteControl
                id={`${baseId}-${item.actividad}-tmin`}
                icono={<ThermometerSnowflake size={18} />}
                titulo="Frío mínimo"
                valor={minMostrado}
                min={rangoTempMin}
                max={rangoTempMax}
                paso={1}
                unidad={sufijo}
                nivel={etiquetaCampo('temperaturaMinimaC', item.temperaturaMinimaC)}
                onCambio={(v) => cambiarLimite(item.actividad, 'temperaturaMinimaC', Math.min(v, maxMostrado - 1), true)}
              />
              {errores[`actividades[${idx}].temperaturaMinimaC`]?.[0] && (
                <span className="field__error">{errores[`actividades[${idx}].temperaturaMinimaC`][0]}</span>
              )}

              <LimiteControl
                id={`${baseId}-${item.actividad}-tmax`}
                icono={<ThermometerSun size={18} />}
                titulo="Calor máximo"
                valor={maxMostrado}
                min={rangoTempMin}
                max={rangoTempMax}
                paso={1}
                unidad={sufijo}
                nivel={etiquetaCampo('temperaturaMaximaC', item.temperaturaMaximaC)}
                onCambio={(v) => cambiarLimite(item.actividad, 'temperaturaMaximaC', Math.max(v, minMostrado + 1), true)}
              />
              {errores[`actividades[${idx}].temperaturaMaximaC`]?.[0] && (
                <span className="field__error">{errores[`actividades[${idx}].temperaturaMaximaC`][0]}</span>
              )}

              <LimiteControl
                id={`${baseId}-${item.actividad}-uv`}
                icono={<Sun size={18} />}
                titulo="¿Cuánto sol (UV) aguantas?"
                prefijo="hasta"
                valor={Math.round(item.uvMaximo)}
                min={1}
                max={12}
                paso={1}
                unidad=""
                nivel={etiquetaCampo('uvMaximo', item.uvMaximo)}
                onCambio={(v) => cambiarLimite(item.actividad, 'uvMaximo', v, false)}
              />
              {errores[`actividades[${idx}].uvMaximo`]?.[0] && (
                <span className="field__error">{errores[`actividades[${idx}].uvMaximo`][0]}</span>
              )}
            </div>
            <button
              type="button"
              className="btn btn--soft limites__reset"
              onClick={() => aplicarEstilo(item.actividad, 'estandar')}
            >
              <RotateCcw size={15} aria-hidden="true" /> Volver a los valores por defecto
            </button>
          </details>
        </section>
      )}
    </fieldset>
  )
}
