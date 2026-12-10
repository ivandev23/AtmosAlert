import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { CircleAlert, Globe, History, Info, LoaderCircle, MapPin, RefreshCw, Search, X } from 'lucide-react'
import type { LugarBusqueda, Ubicacion } from '../../types'
import { buscarLugares } from '../../services/api'
import { CIUDADES, FILTROS_REGION, type FiltroRegionId } from '../../lib/cities'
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
}

export function BuscadorLugares({ ubicacion, onSelect }: Props) {
  const [texto, setTexto] = useState('')
  const [regionId, setRegionId] = useState<FiltroRegionId>('mundo')
  const [abierto, setAbierto] = useState(false)
  const [indiceActivo, setIndiceActivo] = useState(-1)
  const [intento, setIntento] = useState(0)
  const [recientes, setRecientes] = useState<Ubicacion[]>(() => leerLugaresRecientes())
  const [respuesta, setRespuesta] = useState<{ clave: string; estado: EstadoBusqueda } | null>(null)

  const inputId = useId()
  const listboxId = useId()
  const contenedorRef = useRef<HTMLDivElement>(null)
  const opcionesRef = useRef<(HTMLButtonElement | null)[]>([])

  const regionActual = useMemo(
    () => FILTROS_REGION.find((r) => r.id === regionId) ?? FILTROS_REGION[0],
    [regionId],
  )

  const atajos = useMemo(() => {
    const codigos = regionActual.codigos
    if (!codigos) return CIUDADES
    const permitidos = new Set(codigos)
    return CIUDADES.filter((c) => c.codigoPais && permitidos.has(c.codigoPais))
  }, [regionActual])

  useEffect(() => {
    const alClickFuera = (e: PointerEvent) => {
      if (contenedorRef.current && !contenedorRef.current.contains(e.target as Node)) {
        setAbierto(false)
      }
    }
    document.addEventListener('pointerdown', alClickFuera)
    return () => document.removeEventListener('pointerdown', alClickFuera)
  }, [])

  const consulta = texto.trim()
  const claveBusqueda = consulta.length >= MIN_BUSQUEDA ? `${regionId}:${consulta}#${intento}` : null

  useEffect(() => {
    if (claveBusqueda === null) return

    const ctrl = new AbortController()
    const timer = window.setTimeout(() => {
      buscarLugares(consulta, regionActual.paisParam, ctrl.signal)
        .then((res) => {
          if (ctrl.signal.aborted) return
          if (res.lugares.length === 0) {
            setRespuesta({ clave: claveBusqueda, estado: { tipo: 'vacio', consulta } })
            setIndiceActivo(-1)
          } else {
            setRespuesta({ clave: claveBusqueda, estado: { tipo: 'resultados', lugares: res.lugares } })
            setIndiceActivo(0)
          }
        })
        .catch((err: unknown) => {
          if (ctrl.signal.aborted) return
          const mensaje = err instanceof Error ? err.message : 'No se pudo buscar el lugar.'
          setRespuesta({ clave: claveBusqueda, estado: { tipo: 'error', mensaje } })
          setIndiceActivo(-1)
        })
    }, DEBOUNCE_MS)

    return () => {
      window.clearTimeout(timer)
      ctrl.abort()
    }
  }, [claveBusqueda, consulta, regionActual.paisParam])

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
      opcionesRef.current[indiceActivo]?.scrollIntoView({ block: 'nearest' })
    }
  }, [indiceActivo])

  const seleccionarLugar = (u: Ubicacion, limpiarBusqueda = true) => {
    setRecientes(guardarLugarReciente(u))
    if (limpiarBusqueda) {
      setTexto('')
      setAbierto(false)
      setIndiceActivo(-1)
    }
    onSelect(u)
  }

  const resultados = estado.tipo === 'resultados' ? estado.lugares : []
  const mostrarPanel = abierto && estado.tipo !== 'inactivo'

  const alTecla = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      setAbierto(false)
      setIndiceActivo(-1)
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
    } else if (e.key === 'Enter' && mostrarPanel) {
      e.preventDefault()
      const elegido = resultados[indiceActivo >= 0 ? indiceActivo : 0]
      if (elegido) seleccionarLugar(aUbicacion(elegido))
    }
  }

  return (
    <div className="buscador">
      <div className="buscador__filtros" role="group" aria-label="Filtrar búsqueda por región">
        {FILTROS_REGION.map((r) => (
          <button
            key={r.id}
            type="button"
            className="filtro-chip"
            aria-pressed={regionId === r.id}
            onClick={() => {
              setRegionId(r.id)
              setIndiceActivo(-1)
              if (texto.trim().length >= MIN_BUSQUEDA) setAbierto(true)
            }}
          >
            <Globe size={14} aria-hidden="true" />
            <span>{r.etiqueta}</span>
          </button>
        ))}
      </div>

      <div className="buscador__caja" ref={contenedorRef}>
        <label htmlFor={inputId} className="sr-only">
          Buscar ciudad o lugar
        </label>
        <div className="search">
          <Search size={18} aria-hidden="true" />
          <input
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
            placeholder={`Buscar lugar en ${regionActual.etiqueta.toLowerCase()}…`}
            value={texto}
            maxLength={MAX_BUSQUEDA}
            onFocus={() => {
              if (texto.trim().length > 0) setAbierto(true)
            }}
            onChange={(e) => {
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
                setTexto('')
                setAbierto(false)
                setIndiceActivo(-1)
              }}
            >
              <X size={16} aria-hidden="true" />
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
                  Sin resultados para «{estado.consulta}»
                  {regionId !== 'mundo' ? ` en ${regionActual.etiqueta}` : ''}.
                </span>
                {regionId !== 'mundo' && (
                  <button
                    type="button"
                    className="buscador__accion"
                    onClick={() => setRegionId('mundo')}
                  >
                    Buscar en todo el mundo
                  </button>
                )}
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

      {recientes.length > 0 && (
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

      <div className="buscador__bloque">
        <p className="buscador__etiqueta">Atajos ({regionActual.etiqueta})</p>
        <ul className="chips" aria-label="Ciudades recomendadas">
          {atajos.map((c) => (
            <li key={c.id}>
              <button
                type="button"
                className="chip"
                aria-pressed={c.id === ubicacion.id}
                onClick={() => seleccionarLugar(c, false)}
              >
                {c.nombre}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
