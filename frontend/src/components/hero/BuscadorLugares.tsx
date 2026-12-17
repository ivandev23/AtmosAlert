import { useEffect, useId, useRef, useState } from 'react'
import { CircleAlert, History, Info, LoaderCircle, MapPin, RefreshCw, Search, X } from 'lucide-react'
import type { LugarBusqueda, Ubicacion } from '../../types'
import { buscarLugares } from '../../services/api'
import { guardarLugarReciente, leerLugaresRecientes } from '../../lib/lugaresRecientes'

const DEBOUNCE_MS = 300
const MIN_BUSQUEDA = 2
const MAX_BUSQUEDA = 80

type EstadoBusqueda =
  | { tipo: 'inactivo' }
  | { tipo: 'corta' }
  | { tipo: 'cargando' }
  | { tipo: 'error'; mensaje: string }
  | { tipo: 'vacio'; consulta: string }
  | { tipo: 'resultados'; lugares: LugarBusqueda[] }

function aUbicacion(l: LugarBusqueda): Ubicacion {
  const slug = l.nombre.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'lugar'
  return {
    id: `${slug}:${l.latitud.toFixed(3)},${l.longitud.toFixed(3)}`,
    nombre: l.nombre,
    region: l.region || undefined,
    pais: l.pais || undefined,
    codigoPais: l.codigoPais || undefined,
    zonaHoraria: l.zonaHoraria || undefined,
    lat: l.latitud,
    lon: l.longitud,
  }
}

function descripcionLugar(region?: string, pais?: string): string {
  return [region, pais].filter(Boolean).join(', ')
}

interface Props {
  ubicacion: Ubicacion
  onSelect: (u: Ubicacion) => void
  variante?: 'hero' | 'header'
  placeholder?: string
  inputRef?: React.RefObject<HTMLInputElement | null>
  mostrarRecientes?: boolean
}

export function BuscadorLugares({
  ubicacion,
  onSelect,
  variante = 'hero',
  placeholder,
  inputRef,
  mostrarRecientes = variante !== 'header',
}: Props) {
  const [texto, setTexto] = useState('')
  const [abierto, setAbierto] = useState(false)
  const [indiceActivo, setIndiceActivo] = useState(-1)
  const [intento, setIntento] = useState(0)
  const [recientes, setRecientes] = useState<Ubicacion[]>(() => leerLugaresRecientes())
  const [respuesta, setRespuesta] = useState<{ clave: string; estado: EstadoBusqueda } | null>(null)

  const inputId = useId()
  const listboxId = useId()
  const contenedorRef = useRef<HTMLDivElement>(null)
  const inputInternoRef = useRef<HTMLInputElement>(null)
  const opcionesRef = useRef<(HTMLButtonElement | null)[]>([])
  const claveEnvioPendienteRef = useRef<string | null>(null)
  const flujoInmediatoRef = useRef<(() => void) | null>(null)
  const seleccionarRef = useRef<(u: Ubicacion, limpiarBusqueda?: boolean) => void>(() => {})

  const asignarInputRef = (el: HTMLInputElement | null) => {
    inputInternoRef.current = el
    if (inputRef) inputRef.current = el
  }

  useEffect(() => {
    const alClickFuera = (e: PointerEvent) => {
      if (contenedorRef.current && !contenedorRef.current.contains(e.target as Node)) {
        claveEnvioPendienteRef.current = null
        setAbierto(false)
      }
    }
    document.addEventListener('pointerdown', alClickFuera)
    return () => document.removeEventListener('pointerdown', alClickFuera)
  }, [])

  const consulta = texto.trim()
  const claveBusqueda = consulta.length >= MIN_BUSQUEDA ? `${consulta}#${intento}` : null

  useEffect(() => {
    if (claveBusqueda === null) return

    const ctrl = new AbortController()
    let iniciada = false

    const iniciar = () => {
      if (iniciada || ctrl.signal.aborted) return
      iniciada = true
      buscarLugares(consulta, undefined, ctrl.signal)
        .then((res) => {
          if (ctrl.signal.aborted) return
          if (res.lugares.length === 0) {
            claveEnvioPendienteRef.current = null
            setRespuesta({ clave: claveBusqueda, estado: { tipo: 'vacio', consulta } })
            setIndiceActivo(-1)
          } else if (claveEnvioPendienteRef.current === claveBusqueda) {
            setRespuesta({ clave: claveBusqueda, estado: { tipo: 'resultados', lugares: res.lugares } })
            seleccionarRef.current(aUbicacion(res.lugares[0]))
          } else {
            setRespuesta({ clave: claveBusqueda, estado: { tipo: 'resultados', lugares: res.lugares } })
            setIndiceActivo(0)
          }
        })
        .catch((err: unknown) => {
          if (ctrl.signal.aborted) return
          claveEnvioPendienteRef.current = null
          const mensaje = err instanceof Error ? err.message : 'No se pudo buscar el lugar.'
          setRespuesta({ clave: claveBusqueda, estado: { tipo: 'error', mensaje } })
          setIndiceActivo(-1)
        })
    }

    const retraso = claveEnvioPendienteRef.current === claveBusqueda ? 0 : DEBOUNCE_MS
    const timer = window.setTimeout(iniciar, retraso)
    flujoInmediatoRef.current = () => {
      window.clearTimeout(timer)
      iniciar()
    }

    return () => {
      window.clearTimeout(timer)
      flujoInmediatoRef.current = null
      ctrl.abort()
    }
  }, [claveBusqueda, consulta])

  const estado: EstadoBusqueda =
    consulta.length === 0
      ? { tipo: 'inactivo' }
      : consulta.length < MIN_BUSQUEDA
        ? { tipo: 'corta' }
        : respuesta && respuesta.clave === claveBusqueda
          ? respuesta.estado
          : { tipo: 'cargando' }

  useEffect(() => {
    if (indiceActivo >= 0) {
      opcionesRef.current[indiceActivo]?.scrollIntoView?.({ block: 'nearest' })
    }
  }, [indiceActivo])

  const seleccionarLugar = (u: Ubicacion, limpiarBusqueda = true) => {
    claveEnvioPendienteRef.current = null
    setRecientes(guardarLugarReciente(u))
    if (limpiarBusqueda) {
      setTexto('')
      setAbierto(false)
      setIndiceActivo(-1)
      setRespuesta(null)
    }
    onSelect(u)
  }

  useEffect(() => {
    seleccionarRef.current = seleccionarLugar
  })

  const resultados = estado.tipo === 'resultados' ? estado.lugares : []
  const mostrarPanel = abierto && estado.tipo !== 'inactivo'

  const alEnviar = () => {
    if (resultados.length > 0) {
      const elegido = resultados[indiceActivo >= 0 ? indiceActivo : 0]
      if (elegido) {
        seleccionarLugar(aUbicacion(elegido))
        return
      }
    }
    if (claveBusqueda !== null && estado.tipo === 'cargando') {
      claveEnvioPendienteRef.current = claveBusqueda
      setAbierto(true)
      flujoInmediatoRef.current?.()
      return
    }
    if (estado.tipo === 'error' && consulta.length >= MIN_BUSQUEDA) {
      const siguiente = intento + 1
      claveEnvioPendienteRef.current = `${consulta}#${siguiente}`
      setIntento(siguiente)
      setAbierto(true)
      return
    }
    if (consulta.length > 0) setAbierto(true)
    inputInternoRef.current?.focus()
  }

  const alTecla = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      claveEnvioPendienteRef.current = null
      setAbierto(false)
      setIndiceActivo(-1)
      return
    }
    if (e.key === 'Enter') {
      if (consulta.length > 0) {
        // Evita enviar formularios contenedores (p. ej. FormularioFavorito) al confirmar un lugar.
        e.preventDefault()
        alEnviar()
      }
      return
    }
    if (resultados.length === 0) return

    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setAbierto(true)
      setIndiceActivo((i) => (i + 1) % resultados.length)
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setAbierto(true)
      setIndiceActivo((i) => (i <= 0 ? resultados.length - 1 : i - 1))
    }
  }

  const placeholderTexto = placeholder ?? (
    variante === 'header'
      ? 'Busca una ciudad, un lugar o una actividad'
      : 'Buscar ciudad, barrio o lugar…'
  )

  return (
    <div className={`buscador${variante === 'header' ? ' buscador--header' : ''}`}>
      <div className="buscador__caja" ref={contenedorRef}>
        <label htmlFor={inputId} className="sr-only">
          {placeholderTexto}
        </label>
        <div className={`search${variante === 'header' ? ' search--header' : ''}`}>
          <Search size={18} className="search__icon" aria-hidden="true" />
          <input
            ref={asignarInputRef}
            id={inputId}
            type="text"
            role="combobox"
            aria-autocomplete="list"
            aria-expanded={mostrarPanel}
            aria-controls={listboxId}
            aria-activedescendant={
              mostrarPanel && indiceActivo >= 0 && resultados[indiceActivo]
                ? `${listboxId}-opt-${indiceActivo}`
                : undefined
            }
            placeholder={placeholderTexto}
            value={texto}
            maxLength={MAX_BUSQUEDA}
            onFocus={() => {
              if (texto.trim().length > 0) setAbierto(true)
            }}
            onChange={(e) => {
              claveEnvioPendienteRef.current = null
              setTexto(e.target.value)
              setIndiceActivo(-1)
              setAbierto(true)
            }}
            onKeyDown={alTecla}
            autoComplete="off"
          />
          {texto.length > 0 && (
            <button
              type="button"
              className="search__clear"
              aria-label="Limpiar búsqueda"
              onClick={() => {
                claveEnvioPendienteRef.current = null
                setTexto('')
                setAbierto(false)
                setIndiceActivo(-1)
                setRespuesta(null)
              }}
            >
              <X size={16} aria-hidden="true" />
            </button>
          )}
          {variante === 'header' && (
            <button
              type="button"
              className="search__submit"
              aria-label="Buscar"
              onClick={alEnviar}
            >
              <Search size={18} aria-hidden="true" />
            </button>
          )}
        </div>

        {mostrarPanel && (
          <div className="buscador__dropdown" id={listboxId} role="listbox" aria-label="Resultados de lugares">
            {estado.tipo === 'corta' && (
              <p className="buscador__estado" role="status">
                <Info size={16} aria-hidden="true" />
                <span>Escribe al menos {MIN_BUSQUEDA} caracteres para buscar.</span>
              </p>
            )}

            {estado.tipo === 'cargando' && (
              <p className="buscador__estado" role="status">
                <LoaderCircle size={16} className="mapa__girar" aria-hidden="true" />
                <span>Buscando lugares…</span>
              </p>
            )}

            {estado.tipo === 'error' && (
              <div className="buscador__estado buscador__estado--error" role="alert">
                <CircleAlert size={16} aria-hidden="true" />
                <span className="buscador__estado-txt">{estado.mensaje}</span>
                <button
                  type="button"
                  className="buscador__accion"
                  onClick={() => setIntento((n) => n + 1)}
                >
                  <RefreshCw size={14} aria-hidden="true" /> Reintentar
                </button>
              </div>
            )}

            {estado.tipo === 'vacio' && (
              <div className="buscador__estado" role="status">
                <Search size={16} aria-hidden="true" />
                <span className="buscador__estado-txt">
                  Sin resultados para «{estado.consulta}».
                </span>
              </div>
            )}

            {estado.tipo === 'resultados' &&
              resultados.map((lugar, i) => {
                const detalle = descripcionLugar(lugar.region, lugar.pais)
                const activo = i === indiceActivo
                return (
                  <button
                    key={`${lugar.nombre}-${lugar.latitud}-${lugar.longitud}-${i}`}
                    ref={(el) => { opcionesRef.current[i] = el }}
                    id={`${listboxId}-opt-${i}`}
                    type="button"
                    role="option"
                    aria-selected={activo}
                    className={`buscador__opcion${activo ? ' buscador__opcion--activa' : ''}`}
                    onMouseEnter={() => setIndiceActivo(i)}
                    onClick={() => seleccionarLugar(aUbicacion(lugar))}
                  >
                    <MapPin size={16} className="buscador__pin" aria-hidden="true" />
                    <span className="buscador__texto">
                      <strong>{lugar.nombre}</strong>
                      <small>{detalle || 'Ubicación'}</small>
                    </span>
                    {lugar.codigoPais && <span className="buscador__codigo">{lugar.codigoPais}</span>}
                  </button>
                )
              })}
          </div>
        )}
      </div>

      {mostrarRecientes && recientes.length > 0 && (
        <div className="buscador__bloque">
          <p className="buscador__etiqueta">
            <History size={14} aria-hidden="true" /> Últimos lugares
          </p>
          <ul className="chips" aria-label="Últimos lugares consultados">
            {recientes.map((r) => (
              <li key={r.id}>
                <button
                  type="button"
                  className="chip chip--reciente"
                  aria-pressed={r.lat.toFixed(3) === ubicacion.lat.toFixed(3) && r.lon.toFixed(3) === ubicacion.lon.toFixed(3)}
                  onClick={() => seleccionarLugar(r, false)}
                >
                  {r.nombre}
                  {r.codigoPais ? ` · ${r.codigoPais}` : ''}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}
