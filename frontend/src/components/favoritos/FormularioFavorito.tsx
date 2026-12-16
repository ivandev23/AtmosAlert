import { useId, useRef, useState, type FormEvent } from 'react'
import { LocateFixed, Save } from 'lucide-react'
import type { Favorito, LimiteActividad, Ubicacion, Unidad } from '../../types'
import type { DatosFavorito } from '../../services/favoritosService'
import { useGeolocalizacion } from '../../hooks/useGeolocalizacion'
import { ApiError } from '../../services/api'
import { BuscadorLugares } from '../hero/BuscadorLugares'
import { Dialogo } from '../ui/Dialogo'
import { EditorLimites } from './EditorLimites'

interface Props {
  abierto: boolean
  inicial: Favorito | null
  porDefecto: LimiteActividad[]
  unidad: Unidad
  onCerrar: () => void
  onGuardar: (datos: DatosFavorito) => Promise<void>
}

export function FormularioFavorito({ abierto, inicial, porDefecto, unidad, onCerrar, onGuardar }: Props) {
  return (
    <Dialogo
      abierto={abierto}
      titulo={inicial ? 'Editar lugar favorito' : 'Agregar lugar favorito'}
      onCerrar={onCerrar}
      ancho={660}
    >
      {abierto && (
        <ContenidoFormulario
          key={inicial?.id ?? 'nuevo'}
          inicial={inicial}
          porDefecto={porDefecto}
          unidad={unidad}
          onCerrar={onCerrar}
          onGuardar={onGuardar}
        />
      )}
    </Dialogo>
  )
}

function ContenidoFormulario({
  inicial,
  porDefecto,
  unidad,
  onCerrar,
  onGuardar,
}: Omit<Props, 'abierto'>) {
  const nombreId = useId()
  const latId = useId()
  const lonId = useId()

  const [nombre, setNombre] = useState(inicial?.nombre ?? '')
  const [latitud, setLatitud] = useState(inicial ? String(inicial.latitud) : '')
  const [longitud, setLongitud] = useState(inicial ? String(inicial.longitud) : '')
  const [actividades, setActividades] = useState<LimiteActividad[]>(
    inicial?.actividades ?? (porDefecto.length > 0 ? [{ ...porDefecto[0] }] : []),
  )
  const [errores, setErrores] = useState<Record<string, string[]>>({})
  const [errorGeneral, setErrorGeneral] = useState<string | null>(null)
  const [guardando, setGuardando] = useState(false)
  const enviandoRef = useRef(false)
  const nombreAutoRef = useRef<string | null>(null)

  const aplicarUbicacion = (u: Ubicacion) => {
    setLatitud(String(u.lat))
    setLongitud(String(u.lon))
    setErrores((e) => {
      const next = { ...e }
      delete next.latitud
      delete next.longitud
      return next
    })

    // La geolocalización emite primero "Identificando tu ubicación…"; no debe quedar fija en el nombre.
    if (u.id === 'mi-ubicacion' && u.nombre.startsWith('Identificando')) return

    setNombre((prev) => {
      const limpio = prev.trim()
      if (!limpio || limpio === nombreAutoRef.current || limpio.startsWith('Identificando tu ubicaci')) {
        nombreAutoRef.current = u.nombre
        return u.nombre
      }
      return prev
    })
  }

  const geo = useGeolocalizacion(aplicarUbicacion)

  const ubicacionBuscador: Ubicacion = {
    id: inicial?.id ?? 'nuevo',
    nombre: nombre.trim() || 'Buscar lugar',
    lat: Number(latitud) || 4.65,
    lon: Number(longitud) || -74.06,
  }

  const validarLocal = (): Record<string, string[]> => {
    const errs: Record<string, string[]> = {}
    if (!nombre.trim()) errs.nombre = ['Escribe un nombre para este lugar.']
    else if (nombre.trim().length > 80) errs.nombre = ['El nombre no puede superar 80 caracteres.']

    const lat = Number(latitud)
    if (latitud.trim() === '' || Number.isNaN(lat) || lat < -90 || lat > 90) {
      errs.latitud = ['La latitud debe estar entre -90 y 90.']
    }
    const lon = Number(longitud)
    if (longitud.trim() === '' || Number.isNaN(lon) || lon < -180 || lon > 180) {
      errs.longitud = ['La longitud debe estar entre -180 y 180.']
    }
    if (actividades.length === 0) {
      errs.actividades = ['Elige al menos una actividad para este lugar.']
    }
    return errs
  }

  const enviar = async (e: FormEvent) => {
    e.preventDefault()
    if (enviandoRef.current) return

    const locales = validarLocal()
    setErrores(locales)
    setErrorGeneral(null)
    if (Object.keys(locales).length > 0) return

    enviandoRef.current = true
    setGuardando(true)
    try {
      await onGuardar({
        nombre: nombre.trim(),
        latitud: Number(latitud),
        longitud: Number(longitud),
        actividades,
      })
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.status === 404) return
        if (Object.keys(err.campos).length > 0) setErrores(err.campos)
        else setErrorGeneral(err.message)
      } else {
        setErrorGeneral('No se pudo guardar el lugar.')
      }
    } finally {
      enviandoRef.current = false
      setGuardando(false)
    }
  }

  const hayErrorCoords = Boolean(errores.latitud || errores.longitud)
  const resumenCoords =
    latitud.trim() !== '' && longitud.trim() !== '' && !Number.isNaN(Number(latitud)) && !Number.isNaN(Number(longitud))
      ? `${Number(latitud).toFixed(3)}, ${Number(longitud).toFixed(3)}`
      : 'sin definir'

  return (
    <form className="form favorito-form" onSubmit={enviar} noValidate>
      <div className="favorito-form__lugar">
        <div className="favorito-form__lugar-head">
          <span className="field__label">1. Elige el lugar</span>
          <button
            type="button"
            className="btn btn--soft favorito-form__ubicacion"
            onClick={geo.pedir}
            disabled={geo.buscando}
          >
            <LocateFixed size={16} aria-hidden="true" /> {geo.buscando ? 'Ubicando…' : 'Usar mi ubicación'}
          </button>
        </div>
        <BuscadorLugares ubicacion={ubicacionBuscador} onSelect={aplicarUbicacion} />
        {geo.error && <span className="field__error">{geo.error}</span>}
      </div>

      <div className="field">
        <label htmlFor={nombreId} className="field__label">Nombre personalizado</label>
        <div className="field__control">
          <input
            id={nombreId}
            type="text"
            placeholder={geo.buscando ? 'Buscando barrio o ciudad…' : 'Ej. Parque Simón Bolívar'}
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            aria-invalid={errores.nombre ? true : undefined}
            aria-describedby={errores.nombre ? `${nombreId}-err` : undefined}
          />
        </div>
        {errores.nombre && <span id={`${nombreId}-err`} className="field__error">{errores.nombre[0]}</span>}
      </div>

      <details className="favorito-form__coords-box" open={hayErrorCoords ? true : undefined}>
        <summary className="favorito-form__coords-summary">
          Ajustar coordenadas exactas <span className="muted">({resumenCoords})</span>
        </summary>
        <div className="favorito-form__coords">
          <div className="field">
            <label htmlFor={latId} className="field__label">Latitud</label>
            <div className="field__control">
              <input
                id={latId}
                type="number"
                step="any"
                value={latitud}
                onChange={(e) => setLatitud(e.target.value)}
                aria-invalid={errores.latitud ? true : undefined}
                aria-describedby={errores.latitud ? `${latId}-err` : undefined}
              />
            </div>
            {errores.latitud && <span id={`${latId}-err`} className="field__error">{errores.latitud[0]}</span>}
          </div>

          <div className="field">
            <label htmlFor={lonId} className="field__label">Longitud</label>
            <div className="field__control">
              <input
                id={lonId}
                type="number"
                step="any"
                value={longitud}
                onChange={(e) => setLongitud(e.target.value)}
                aria-invalid={errores.longitud ? true : undefined}
                aria-describedby={errores.longitud ? `${lonId}-err` : undefined}
              />
            </div>
            {errores.longitud && <span id={`${lonId}-err`} className="field__error">{errores.longitud[0]}</span>}
          </div>
        </div>
      </details>

      <EditorLimites
        valor={actividades}
        porDefecto={porDefecto}
        unidad={unidad}
        errores={errores}
        onCambio={setActividades}
      />

      {errorGeneral && <p className="auth-status auth-status--error" role="alert">{errorGeneral}</p>}

      <div className="dialogo__acciones favorito-form__acciones">
        <button type="button" className="btn btn--soft" onClick={onCerrar} disabled={guardando}>
          Cancelar
        </button>
        <button
          type="submit"
          className="btn btn--primary"
          disabled={guardando || geo.buscando}
          aria-busy={guardando}
        >
          <Save size={18} aria-hidden="true" /> {guardando ? 'Guardando…' : 'Guardar'}
        </button>
      </div>
    </form>
  )
}
