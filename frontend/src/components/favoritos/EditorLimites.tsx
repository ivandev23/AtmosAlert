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

  const restablecer = (act: ActividadId) => {
    limpiarBorradoresDe(act)
    const def = { ...defectoDe(act) }
    onCambio(valor.map((v) => (v.actividad === act ? def : v)))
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

  const campos: { key: CampoLimite; label: string; step: number; esTemp: boolean }[] = [
    { key: 'lluviaMaximaPct', label: 'Lluvia máxima (%)', step: 5, esTemp: false },
    { key: 'vientoMaximoKmh', label: 'Viento máximo (km/h)', step: 5, esTemp: false },
    { key: 'temperaturaMinimaC', label: `Temperatura mínima (${sufijo})`, step: 1, esTemp: true },
    { key: 'temperaturaMaximaC', label: `Temperatura máxima (${sufijo})`, step: 1, esTemp: true },
    { key: 'uvMaximo', label: 'Índice UV máximo', step: 1, esTemp: false },
  ]

  return (
    <fieldset className="limites">
      <legend className="field__label">Actividades y límites</legend>
      <p className="field__hint">Activa una o varias actividades para personalizar sus umbrales.</p>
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
                <div className="limites__campos">
                  {campos.map(({ key, label, step, esTemp }) => {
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
                        {errCampo && <span id={`${inputId}-err`} className="field__error">{errCampo}</span>}
                      </div>
                    )
                  })}
                </div>
                <button
                  type="button"
                  className="btn btn--soft limites__reset"
                  onClick={() => restablecer(act.id)}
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
