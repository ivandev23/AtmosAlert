import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { ArrowLeft, ArrowRight, LocateFixed, Save } from 'lucide-react'
import type { DiaPronostico, Favorito, LimiteActividad, Ubicacion, Unidad } from '../../types'
import type { DatosFavorito } from '../../services/favoritosService'
import { getPronostico } from '../../services/api'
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

function contarDiasBuenos(dias: DiaPronostico[], lim: LimiteActividad): number {
  return dias.filter(
    (d) =>
      d.probabilidadLluvia <= lim.lluviaMaximaPct &&
      d.vientoMaxKmh <= lim.vientoMaximoKmh &&
      d.minima >= lim.temperaturaMinimaC &&
      d.maxima <= lim.temperaturaMaximaC &&
      d.uv <= lim.uvMaximo,
  ).length
}

export function FormularioFavorito({ abierto, inicial, porDefecto, unidad, onCerrar, onGuardar }: Props) {
  const [hayCambios, setHayCambios] = useState(false)
  const [pedirSalida, setPedirSalida] = useState(false)

  const intentarCerrar = () => {
    if (hayCambios) setPedirSalida(true)
    else onCerrar()
  }

  return (
    <Dialogo
      abierto={abierto}
      titulo={inicial ? 'Editar lugar favorito' : 'Agregar lugar favorito'}
      onCerrar={intentarCerrar}
      ancho={660}
      className="dialogo--favorito"
    >
      {abierto && (
        <ContenidoFormulario
          key={inicial?.id ?? 'nuevo'}
          inicial={inicial}
          porDefecto={porDefecto}
          unidad={unidad}
          pedirSalida={pedirSalida}
          onCancelarSalida={() => setPedirSalida(false)}
          onCambioSucio={setHayCambios}
          onCerrar={intentarCerrar}
          onForzarCerrar={() => {
            setPedirSalida(false)
            onCerrar()
          }}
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
  pedirSalida,
  onCancelarSalida,
  onCambioSucio,
  onCerrar,
  onForzarCerrar,
  onGuardar,
}: Omit<Props, 'abierto'> & {
  pedirSalida: boolean
  onCancelarSalida: () => void
  onCambioSucio: (sucio: boolean) => void
  onForzarCerrar: () => void
}) {
  const esCreacion = inicial === null
  const nombreId = useId()
  const latId = useId()
  const lonId = useId()

  const actividadesIniciales = inicial?.actividades ?? (porDefecto.length > 0 ? [{ ...porDefecto[0] }] : [])
  const [paso, setPaso] = useState<'lugar' | 'limites'>(esCreacion ? 'lugar' : 'limites')
  const [nombre, setNombre] = useState(inicial?.nombre ?? '')
  const [latitud, setLatitud] = useState(inicial ? String(inicial.latitud) : '')
  const [longitud, setLongitud] = useState(inicial ? String(inicial.longitud) : '')
  const [actividades, setActividades] = useState<LimiteActividad[]>(actividadesIniciales)
  const [errores, setErrores] = useState<Record<string, string[]>>({})
  const [errorGeneral, setErrorGeneral] = useState<string | null>(null)
  const [guardando, setGuardando] = useState(false)
  const [diasSemana, setDiasSemana] = useState<{ clave: string; dias: DiaPronostico[] }>({ clave: '', dias: [] })
  const enviandoRef = useRef(false)
  const nombreAutoRef = useRef<string | null>(null)

  const firmaBase = useRef(
    JSON.stringify({
      nombre: (inicial?.nombre ?? '').trim(),
      latitud: inicial ? String(inicial.latitud) : '',
      longitud: inicial ? String(inicial.longitud) : '',
      actividades: actividadesIniciales,
    }),
  )

  useEffect(() => {
    const actual = JSON.stringify({
      nombre: nombre.trim(),
      latitud,
      longitud,
      actividades,
    })
    onCambioSucio(actual !== firmaBase.current)
  }, [nombre, latitud, longitud, actividades, onCambioSucio])

  const latNum = Number(latitud)
  const lonNum = Number(longitud)
  const coordsValidas =
    latitud.trim() !== '' &&
    longitud.trim() !== '' &&
    !Number.isNaN(latNum) &&
    !Number.isNaN(lonNum) &&
    latNum >= -90 &&
    latNum <= 90 &&
    lonNum >= -180 &&
    lonNum <= 180

  const claveCoords = coordsValidas ? `${latNum.toFixed(4)},${lonNum.toFixed(4)}` : ''

  useEffect(() => {
    if (!coordsValidas) return
    const ctrl = new AbortController()
    getPronostico({ id: inicial?.id ?? 'preview', nombre: 'Lugar', lat: latNum, lon: lonNum }, ctrl.signal)
      .then((p) => setDiasSemana({ clave: claveCoords, dias: p.dias }))
      .catch(() => {
        if (!ctrl.signal.aborted) setDiasSemana({ clave: claveCoords, dias: [] })
      })
    return () => ctrl.abort()
  }, [coordsValidas, claveCoords, latNum, lonNum, inicial?.id])

  const diasPreview = diasSemana.clave === claveCoords ? diasSemana.dias : []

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
    lat: latNum || 4.65,
    lon: lonNum || -74.06,
  }

  const validarLugar = (): Record<string, string[]> => {
    const errs: Record<string, string[]> = {}
    if (!nombre.trim()) errs.nombre = ['Escribe un nombre para este lugar.']
    else if (nombre.trim().length > 80) errs.nombre = ['El nombre no puede superar 80 caracteres.']

    if (latitud.trim() === '' || Number.isNaN(latNum) || latNum < -90 || latNum > 90) {
      errs.latitud = ['La latitud debe estar entre -90 y 90.']
    }
    if (longitud.trim() === '' || Number.isNaN(lonNum) || lonNum < -180 || lonNum > 180) {
      errs.longitud = ['La longitud debe estar entre -180 y 180.']
    }
    return errs
  }

  const validarLocal = (): Record<string, string[]> => {
    const errs = validarLugar()
    if (actividades.length === 0) {
      errs.actividades = ['Elige al menos una actividad para este lugar.']
    }
    return errs
  }

  const irAPasoLimites = () => {
    const errsLugar = validarLugar()
    setErrores(errsLugar)
    if (Object.keys(errsLugar).length > 0) return
    setPaso('limites')
  }

  const enviar = async (e: FormEvent) => {
    e.preventDefault()
    if (esCreacion && paso === 'lugar') {
      irAPasoLimites()
      return
    }
    if (enviandoRef.current) return

    const locales = validarLocal()
    setErrores(locales)
    setErrorGeneral(null)
    if (Object.keys(locales).length > 0) {
      if (esCreacion && (locales.nombre || locales.latitud || locales.longitud)) setPaso('lugar')
      return
    }

    enviandoRef.current = true
    setGuardando(true)
    try {
      await onGuardar({
        nombre: nombre.trim(),
        latitud: latNum,
        longitud: lonNum,
        actividades,
      })
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.status === 404) return
        if (Object.keys(err.campos).length > 0) {
          setErrores(err.campos)
          if (esCreacion && (err.campos.nombre || err.campos.latitud || err.campos.longitud)) setPaso('lugar')
        } else {
          setErrorGeneral(err.message)
        }
      } else {
        setErrorGeneral('No se pudo guardar el lugar.')
      }
    } finally {
      enviandoRef.current = false
      setGuardando(false)
    }
  }

  const hayErrorCoords = Boolean(errores.latitud || errores.longitud)
  const resumenCoords = coordsValidas ? `${latNum.toFixed(3)}, ${lonNum.toFixed(3)}` : 'sin definir'

  const mostrarLugar = !esCreacion || paso === 'lugar'
  const mostrarLimites = !esCreacion || paso === 'limites'

  return (
    <form className="form favorito-form" onSubmit={enviar} noValidate>
      {esCreacion && (
        <p className="favorito-form__paso">
          <span className="limites__contador">Paso {paso === 'lugar' ? '1 de 2' : '2 de 2'}</span>
          <span>{paso === 'lugar' ? '¿Dónde queda?' : `¿Qué haces en ${nombre.trim() || 'este lugar'}?`}</span>
        </p>
      )}

      {mostrarLugar && (
        <>
          <div className="favorito-form__lugar">
            <div className="favorito-form__lugar-head">
              <span className="field__label">{esCreacion ? 'Busca el lugar o usa tu GPS' : 'Cambiar ubicación'}</span>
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
        </>
      )}

      {mostrarLimites && (
        <EditorLimites
          valor={actividades}
          porDefecto={porDefecto}
          unidad={unidad}
          errores={errores}
          onCambio={setActividades}
          renderResumenExtra={(act) => {
            if (diasPreview.length === 0) return null
            const buenos = contarDiasBuenos(diasPreview, act)
            return (
              <p className="panel__preview" aria-live="polite">
                Con estos límites esta semana tendrías{' '}
                <strong>
                  {buenos} {buenos === 1 ? 'día bueno' : 'días buenos'}
                </strong>{' '}
                de {diasPreview.length}.
              </p>
            )
          }}
        />
      )}

      {errorGeneral && <p className="auth-status auth-status--error" role="alert">{errorGeneral}</p>}

      {pedirSalida && (
        <div className="favorito-form__aviso-salida" role="alert">
          <p>Tienes cambios sin guardar. ¿Seguro que quieres salir?</p>
          <div className="favorito-form__aviso-acciones">
            <button type="button" className="btn btn--soft" onClick={onCancelarSalida}>
              Seguir editando
            </button>
            <button type="button" className="btn btn--peligro" onClick={onForzarCerrar}>
              Salir sin guardar
            </button>
          </div>
        </div>
      )}

      <div className="dialogo__acciones favorito-form__acciones">
        {esCreacion && paso === 'limites' ? (
          <button type="button" className="btn btn--soft" onClick={() => setPaso('lugar')} disabled={guardando}>
            <ArrowLeft size={17} aria-hidden="true" /> Cambiar lugar
          </button>
        ) : (
          <button type="button" className="btn btn--soft" onClick={onCerrar} disabled={guardando}>
            Cancelar
          </button>
        )}

        {esCreacion && paso === 'lugar' ? (
          <button type="button" className="btn btn--primary" onClick={irAPasoLimites} disabled={geo.buscando}>
            Siguiente <ArrowRight size={17} aria-hidden="true" />
          </button>
        ) : (
          <button
            type="submit"
            className="btn btn--primary"
            disabled={guardando || geo.buscando}
            aria-busy={guardando}
          >
            <Save size={18} aria-hidden="true" /> {guardando ? 'Guardando…' : 'Guardar'}
          </button>
        )}
      </div>
    </form>
  )
}
