import 'leaflet/dist/leaflet.css'
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import L from 'leaflet'
import {
  CircleMarker, MapContainer, Popup, TileLayer, WMSTileLayer, useMap, useMapEvents,
} from 'react-leaflet'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import {
  ChevronDown, CircleAlert, CloudRain, Droplets, ExternalLink, EyeOff, Globe, Info, Layers, LoaderCircle,
  MapPin, Maximize, Minimize, Minus, Pause, Play, Plus, RefreshCw, Satellite, Tornado, Umbrella, Wind, X,
} from 'lucide-react'
import type {
  Ciclon, RespuestaViento, Ubicacion, VientoPunto,
} from '../../types'
import { getCiclones, getLugarMapa, getViento, type AreaVisible } from '../../services/api'
import { useFetch } from '../../hooks/useFetch'
import { horaDe } from '../../lib/format'
import {
  LEYENDA_RADAR, RADAR_ATRIBUCION, RADAR_CAPA, RADAR_FUENTE, RADAR_VIGENCIA_MS, RADAR_WMS,
  getTiemposRadar, getValorRadar, intensidadRadar, radarCubrePunto,
} from '../../lib/radar'
import {
  MMH_MINIMO, SATELITE_ATRIBUCION, SATELITE_FUENTE, SATELITE_VIGENCIA_MS,
  getTiemposSatelite, getValorSatelite, mmhADbz,
} from '../../lib/satelite'
import { ZONAS_MAPA, type ZonaMapaId } from '../../lib/zonasMapa'
import { LEYENDA_VIENTO, VIENTO_ATRIBUCION, VIENTO_FUENTE, nivelViento, puntoCardinal } from '../../lib/viento'
import { MotorParticulas, crearCampo, crearRejilla } from '../../lib/particulas'
import { CapaLluviaSatelite } from '../../lib/lluviaSatelite'
import { BotonTip } from '../ui/Tooltip'
import { CapaCiclones } from './CapaCiclones'
import { CapaMares } from './CapaMares'
import {
  ALERTA_TEXTO, CICLONES_ATRIBUCION, CICLONES_FUENTE, COLOR_CATEGORIA, ORDEN_CATEGORIAS, nombreCategoria,
} from '../../lib/ciclones'

/** Centro aproximado de EE. UU. continental. */
const CENTRO: L.LatLngTuple = [39.5, -98.35]
const ZOOM_INICIAL = 4
/** Solo se limita el norte y el sur: hacia los lados el mapa se repite y da la vuelta al mundo. */
const LIMITES_MUNDO: L.LatLngBoundsExpression = [[-85.05, -100000], [85.05, 100000]]

/** Mosaicos públicos de OpenStreetMap: válidos para la demo, no para producción. */
const OSM_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png'
const OSM_ATRIBUCION = '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>'

const PASO_ANIMACION_MS = 700
const REFRESCO_LLUVIA_MS = 5 * 60 * 1000
const PUNTOS_VIENTO = 100
/** Separación (px) de las celdas del campo de viento en pantalla. */
const CELDA_CAMPO = 8
/** Por debajo de este ancho del mapa se usa el diseño compacto (hoja inferior, solo íconos). */
const ANCHO_COMPACTO = 560
const LIMITE_TIP = '.mapa__canvas'

const MARCADOR_PUNTO_OPCIONES: L.PathOptions = {
  color: '#fff',
  weight: 3,
  fillColor: '#0b6e85',
  fillOpacity: 1,
}

const CACHE_PARAMS_RADAR = new Map<string, L.WMSParams>()

function paramsRadarDe(tiempo: string): L.WMSParams {
  let params = CACHE_PARAMS_RADAR.get(tiempo)
  if (!params) {
    params = {
      layers: RADAR_CAPA,
      format: 'image/png',
      transparent: true,
      version: '1.3.0',
      time: tiempo,
    } as unknown as L.WMSParams
    CACHE_PARAMS_RADAR.set(tiempo, params)
    if (CACHE_PARAMS_RADAR.size > 48) {
      const primero = CACHE_PARAMS_RADAR.keys().next().value
      if (primero !== undefined) CACHE_PARAMS_RADAR.delete(primero)
    }
  }
  return params
}

/**
 * Fuente de la capa de lluvia:
 * - radar: NOAA, alta resolución y casi en vivo, solo EE. UU. continental.
 * - satelite: NASA GPM IMERG, todo el mundo, más gruesa y con ~4-6 h de retraso.
 */
type FuenteLluvia = 'radar' | 'satelite'

interface ConsultaPunto {
  lat: number
  lon: number
  /** Fuente e imagen de lluvia al momento del toque; null si la capa está apagada. */
  lluvia: { fuente: FuenteLluvia; tiempo: string } | null
  /** Se tocó fuera de la cobertura del radar con el radar activo. */
  fueraRadar: boolean
  /** Ciclón elegido al tocar su ícono. */
  ciclon: Ciclon | null
}

/** Longitud llevada a [-180, 180) (el mapa repetido usa valores fuera de ese rango). */
const lonNormal = (lon: number) => ((((lon + 180) % 360) + 360) % 360) - 180

function leerArea(map: L.Map): AreaVisible {
  const b = map.getBounds()
  const r = (n: number) => Math.round(n * 100) / 100
  // Al alejarse mucho se ve más de una vuelta: se pide como mucho 360° alrededor del centro.
  let oeste = b.getWest()
  let este = b.getEast()
  if (este - oeste > 360) {
    const centro = (este + oeste) / 2
    oeste = centro - 180
    este = centro + 180
  }
  return {
    norte: r(Math.min(90, b.getNorth())),
    sur: r(Math.max(-90, b.getSouth())),
    este: r(Math.min(540, este)),
    oeste: r(Math.max(-540, oeste)),
  }
}

const mismaArea = (a: AreaVisible | null, b: AreaVisible) =>
  a !== null && a.norte === b.norte && a.sur === b.sur && a.este === b.este && a.oeste === b.oeste

function EventosMapa({ onArea, onDrag, onClick }: {
  onArea: (a: AreaVisible) => void
  onDrag: () => void
  onClick: (latlng: L.LatLng) => void
}) {
  const mapa = useMap()
  const handlersRef = useRef({ onArea, onDrag, onClick })

  useEffect(() => {
    handlersRef.current = { onArea, onDrag, onClick }
  })

  const mapaHandlers = useMemo<L.LeafletEventHandlerFnMap>(() => ({
    dragstart: () => handlersRef.current.onDrag(),
    moveend: () => handlersRef.current.onArea(leerArea(mapa)),
    resize: () => handlersRef.current.onArea(leerArea(mapa)),
    click: (e: L.LeafletMouseEvent) => handlersRef.current.onClick(e.latlng),
  }), [mapa])

  useMapEvents(mapaHandlers)
  useEffect(() => onArea(leerArea(mapa)), [mapa, onArea])
  return null
}

/** Agrega un texto de atribución al mapa mientras el componente está montado. */
function Atribucion({ texto }: { texto: string }) {
  const map = useMap()
  useEffect(() => {
    map.attributionControl.addAttribution(texto)
    return () => {
      map.attributionControl.removeAttribution(texto)
    }
  }, [map, texto])
  return null
}

/**
 * Partículas de viento en un canvas dentro de un panel propio de Leaflet.
 * Se ocultan mientras el mapa se mueve y se recalculan al terminar el movimiento.
 */
function CapaParticulas({ datos, estatico }: { datos: RespuestaViento; estatico: boolean }) {
  const map = useMap()
  const motor = useRef<MotorParticulas | null>(null)
  const lienzo = useRef<HTMLCanvasElement | null>(null)

  useEffect(() => {
    const panel = map.getPane('viento') ?? map.createPane('viento')
    panel.style.zIndex = '450'
    panel.style.pointerEvents = 'none'
    const canvas = L.DomUtil.create('canvas', 'mapa__particulas', panel)
    lienzo.current = canvas
    motor.current = new MotorParticulas(canvas, LEYENDA_VIENTO)
    return () => {
      motor.current?.detener()
      canvas.remove()
      motor.current = null
      lienzo.current = null
    }
  }, [map])

  useEffect(() => {
    const m = motor.current
    const canvas = lienzo.current
    if (!m || !canvas) return
    const rejilla = crearRejilla(datos.puntos)

    const dibujar = () => {
      m.detener()
      if (!rejilla || document.hidden) {
        m.limpiar()
        return
      }
      const { x, y } = map.getSize()
      L.DomUtil.setPosition(canvas, map.containerPointToLayerPoint([0, 0]))
      const campo = crearCampo(rejilla, x, y, CELDA_CAMPO, (px, py) => {
        const ll = map.containerPointToLatLng([px, py])
        return [ll.lat, ll.lng]
      })
      m.configurar(x, y, campo)
      canvas.style.visibility = 'visible'
      m.iniciar(estatico)
    }
    const ocultar = () => {
      m.detener()
      canvas.style.visibility = 'hidden'
    }

    dibujar()
    map.on('movestart zoomstart', ocultar)
    map.on('moveend resize', dibujar)
    document.addEventListener('visibilitychange', dibujar)
    return () => {
      map.off('movestart zoomstart', ocultar)
      map.off('moveend resize', dibujar)
      document.removeEventListener('visibilitychange', dibujar)
      m.detener()
    }
  }, [map, datos, estatico])

  return null
}

/** Lluvia satelital dibujada en canvas con la misma escala de colores que el radar. */
function CapaSatelite({ tiempo, opacidad }: { tiempo: string; opacidad: number }) {
  const map = useMap()
  const capa = useRef<CapaLluviaSatelite | null>(null)

  useEffect(() => {
    const c = new CapaLluviaSatelite(tiempo, {
      opacity: 0,
      zIndex: 10,
      className: 'mapa__satelite',
    })
    c.addTo(map)
    capa.current = c
    return () => {
      c.remove()
      capa.current = null
    }
  }, [map, tiempo])

  // Corre después de crear la capa (y cada vez que cambia la imagen o la opacidad).
  useEffect(() => {
    capa.current?.setOpacity(opacidad)
  }, [opacidad, tiempo])

  return null
}

const kmh = (n: number) => `${Math.round(n)} km/h`

function hace(iso: string, ahora: number): string {
  const min = Math.max(0, Math.round((ahora - Date.parse(iso)) / 60000))
  if (min === 0) return 'ahora'
  if (min < 90) return `hace ${min} min`
  if (min < 48 * 60) return `hace ${Math.round(min / 60)} h`
  return `hace ${Math.round(min / 1440)} d`
}

function coordenadas(lat: number, lonMapa: number): string {
  const f = (n: number) => Math.abs(n).toFixed(2)
  const lon = lonNormal(lonMapa)
  return `${f(lat)}° ${lat >= 0 ? 'N' : 'S'}, ${f(lon)}° ${lon >= 0 ? 'E' : 'O'}`
}

function puntoMasCercano<T extends { lat: number; lon: number }>(puntos: T[], lat: number, lon: number): T | null {
  let mejor: T | null = null
  let dist = Infinity
  for (const p of puntos) {
    const d = (p.lat - lat) ** 2 + (p.lon - lon) ** 2
    if (d < dist) {
      dist = d
      mejor = p
    }
  }
  return mejor
}

const progreso = (pct: number) => ({ '--progreso': `${pct}%` }) as CSSProperties

// ---------- Tarjeta del punto ----------

function Seccion({ icono, titulo, tipo, children }: {
  icono: ReactNode
  titulo: string
  tipo: 'radar' | 'viento' | 'ciclon'
  children: ReactNode
}) {
  return (
    <section className="punto__seccion">
      <p className="punto__seccion-titulo">
        <span className={`punto__chip punto__chip--${tipo}`} aria-hidden="true">{icono}</span>
        {titulo}
      </p>
      {children}
    </section>
  )
}

function Dato({ etiqueta, valor }: { etiqueta: string; valor: ReactNode }) {
  return (
    <div className="punto__dato">
      <dt>{etiqueta}</dt>
      <dd>{valor}</dd>
    </div>
  )
}

function Brujula({ grados }: { grados: number }) {
  return (
    <svg className="punto__brujula" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"
      style={{ transform: `rotate(${(grados + 180) % 360}deg)` }}>
      <path d="M12 2 L18 20 L12 15.5 L6 20 Z" fill="currentColor" />
    </svg>
  )
}

function SeccionLluvia({ fuente, valor, cargando, error, tiempo, ahora }: {
  fuente: FuenteLluvia
  valor: number | null
  cargando: boolean
  error: boolean
  tiempo: string
  ahora: number
}) {
  const esRadar = fuente === 'radar'
  // El satélite da mm/h: se pasa a dBZ para usar la misma escala y los mismos nombres que el radar.
  const dbz = valor === null ? null : esRadar ? valor : valor < MMH_MINIMO ? null : mmhADbz(valor)
  const nivel = dbz === null ? null : [...LEYENDA_RADAR].reverse().find((n) => dbz >= n.desde)
  const intensidad = intensidadRadar(dbz)
  const numero = valor === null ? '—' : esRadar ? Math.round(valor) : valor < 10 ? valor.toFixed(1) : Math.round(valor)
  return (
    <Seccion icono={esRadar ? <Droplets size={14} /> : <Satellite size={14} />} titulo={esRadar ? 'Radar' : 'Lluvia · satélite'} tipo="radar">
      {cargando && (
        <div className="punto__cargando" role="status" aria-label="Consultando lluvia"><span /><span /></div>
      )}
      {error && <p className="punto__error">No se pudo leer la lluvia en este punto.</p>}
      {!cargando && !error && (
        <div className="punto__principal">
          <span className="punto__valor">
            {numero}
            {valor !== null && <small>{esRadar ? ' dBZ' : ' mm/h'}</small>}
          </span>
          <span className="punto__pill">
            <i style={{ background: nivel?.color ?? '#c5d0dc' }} aria-hidden="true" />
            {intensidad}
          </span>
        </div>
      )}
      <dl className="punto__datos">
        <Dato etiqueta={esRadar ? 'Imagen' : 'Estimación'} valor={horaDe(tiempo)} />
        <Dato etiqueta="Antigüedad" valor={hace(tiempo, ahora)} />
      </dl>
      <p className="punto__fuente">Fuente: {esRadar ? RADAR_FUENTE : SATELITE_FUENTE}</p>
    </Seccion>
  )
}

function SeccionViento({ punto }: { punto: VientoPunto | null }) {
  return (
    <Seccion icono={<Wind size={14} />} titulo="Viento" tipo="viento">
      {punto ? (
        <>
          <div className="punto__principal">
            <span className="punto__valor" style={{ color: nivelViento(punto.velocidadKmh).color }}>
              {Math.round(punto.velocidadKmh)}<small> km/h</small>
            </span>
            <span className="punto__pill">
              <Brujula grados={punto.direccionGrados} />
              Del {puntoCardinal(punto.direccionGrados)} · {Math.round(punto.direccionGrados)}°
            </span>
          </div>
          <dl className="punto__datos">
            {punto.rafagaKmh !== null && <Dato etiqueta="Ráfagas" valor={kmh(punto.rafagaKmh)} />}
            <Dato etiqueta="Hora del dato" valor={horaDe(punto.hora)} />
            <Dato etiqueta="Punto medido" valor={`${punto.lat.toFixed(2)}, ${punto.lon.toFixed(2)}`} />
          </dl>
          <p className="punto__fuente">Fuente: {VIENTO_FUENTE}</p>
        </>
      ) : (
        <p className="punto__error">Sin datos de viento cerca de este punto.</p>
      )}
    </Seccion>
  )
}

function SeccionFueraRadar() {
  return (
    <Seccion icono={<Droplets size={14} />} titulo="Lluvia · radar" tipo="radar">
      <p className="punto__aviso">
        El radar de NOAA no cubre este punto. Centra el mapa fuera de EE. UU. para ver la lluvia estimada por satélite.
      </p>
    </Seccion>
  )
}

function SeccionCiclon({ c, ahora }: { c: Ciclon; ahora: number }) {
  const a = c.actual
  const color = COLOR_CATEGORIA[c.categoria]
  const siguiente = c.pronostico[0]
  return (
    <Seccion icono={<Tornado size={14} />} titulo="Ciclón tropical" tipo="ciclon">
      <p className="punto__ciclon-nombre">{c.nombre}</p>
      <div className="punto__principal">
        <span className="punto__valor" style={{ color }}>
          {Math.round(a.vientoKmh)}<small> km/h</small>
        </span>
        <span className="punto__pill">
          <i style={{ background: color }} aria-hidden="true" />
          {nombreCategoria(c.categoria, a.lat, a.lon)}
        </span>
      </div>
      <dl className="punto__datos">
        {a.rafagaKmh !== null && <Dato etiqueta="Ráfagas" valor={kmh(a.rafagaKmh)} />}
        {a.presionHpa !== null && <Dato etiqueta="Presión" valor={`${Math.round(a.presionHpa)} hPa`} />}
        <Dato etiqueta="Último aviso" valor={`${horaDe(a.fecha)} (${hace(a.fecha, ahora)})`} />
        <Dato etiqueta="Alerta GDACS" valor={<span className={`punto__alerta punto__alerta--${c.alerta}`}>{ALERTA_TEXTO[c.alerta]}</span>} />
        {siguiente && (
          <Dato etiqueta="Pronóstico" valor={`${Math.round(siguiente.vientoKmh)} km/h · ${horaDe(siguiente.fecha)}`} />
        )}
      </dl>
      <p className="punto__fuente">
        Fuente: {CICLONES_FUENTE} · avisos de {c.agencia}
        {c.reporte && (
          <>
            {' · '}
            <a href={c.reporte} target="_blank" rel="noopener noreferrer">
              Reporte <ExternalLink size={11} aria-hidden="true" />
            </a>
          </>
        )}
      </p>
    </Seccion>
  )
}

function Leyenda({ titulo, colores, etiquetas, extremos }: {
  titulo: string
  colores: string[]
  etiquetas: string[]
  extremos: string[]
}) {
  return (
    <div className="mapa-panel mapa-leyenda">
      <p className="mapa-leyenda__titulo">{titulo}</p>
      <div className="mapa-leyenda__barra" style={{ background: `linear-gradient(90deg, ${colores.join(', ')})` }} aria-hidden="true" />
      <ul className="sr-only">
        {etiquetas.map((e) => <li key={e}>{e}</li>)}
      </ul>
      <p className="mapa-leyenda__extremos" aria-hidden="true">
        {extremos.map((e) => <span key={e}>{e}</span>)}
      </p>
    </div>
  )
}

const CURVA_PLIEGUE: [number, number, number, number] = [0.22, 1, 0.36, 1]

function ContenidoPlegable({
  abierto, eje, reducido, sinRetardo = false, className = '', children,
}: {
  abierto: boolean
  eje: 'x' | 'y'
  reducido: boolean
  sinRetardo?: boolean
  className?: string
  children: ReactNode
}) {
  const cerrado = reducido
    ? { opacity: 0, transition: { duration: 0 } }
    : eje === 'x'
      ? { opacity: 0, width: 0, overflow: 'hidden' as const, transition: { duration: 0.2, ease: CURVA_PLIEGUE } }
      : { opacity: 0, height: 0, overflow: 'hidden' as const, transition: { duration: 0.2, ease: CURVA_PLIEGUE } }
  const abierta = reducido
    ? { opacity: 1, transition: { duration: 0 } }
    : eje === 'x'
      ? {
          opacity: 1,
          width: 'auto' as const,
          transition: { duration: 0.22, delay: sinRetardo ? 0 : 0.08, ease: CURVA_PLIEGUE },
          transitionEnd: { overflow: 'visible' as const },
        }
      : {
          opacity: 1,
          height: 'auto' as const,
          transition: { duration: 0.22, delay: sinRetardo ? 0 : 0.06, ease: CURVA_PLIEGUE },
          transitionEnd: { overflow: 'visible' as const },
        }

  return (
    <AnimatePresence initial={false}>
      {abierto && (
        <motion.div
          className={className}
          initial={reducido ? false : cerrado}
          animate={abierta}
          exit={cerrado}
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  )
}

function EtiquetaPliegue({
  visible, reducido, retardo = 0, conPadding = false, children,
}: {
  visible: boolean
  reducido: boolean
  retardo?: number
  conPadding?: boolean
  children: ReactNode
}) {
  const cerrada = reducido
    ? { opacity: 0, transition: { duration: 0 } }
    : {
        opacity: 0,
        width: 0,
        paddingLeft: 0,
        overflow: 'hidden' as const,
        transition: { duration: 0.1, ease: CURVA_PLIEGUE },
      }
  const abierta = reducido
    ? { opacity: 1, transition: { duration: 0 } }
    : {
        opacity: 1,
        width: 'auto' as const,
        paddingLeft: conPadding ? 12 : 0,
        transition: { duration: 0.18, delay: retardo, ease: CURVA_PLIEGUE },
        transitionEnd: { overflow: 'visible' as const },
      }

  return (
    <AnimatePresence initial={false}>
      {visible && (
        <motion.span
          className="mapa-plegar__etiqueta"
          initial={reducido ? false : cerrada}
          animate={abierta}
          exit={cerrada}
        >
          {children}
        </motion.span>
      )}
    </AnimatePresence>
  )
}

// ---------- Vista ----------

interface Props {
  onVerPronostico?: (u: Ubicacion, ciclon?: Ciclon) => void
}

export default function MapaClima({ onVerPronostico }: Props = {}) {
  const reducido = useReducedMotion() ?? false
  const raiz = useRef<HTMLDivElement>(null)
  const lienzoRef = useRef<HTMLDivElement>(null)
  const [mapa, setMapa] = useState<L.Map | null>(null)
  const [lluvia, setLluvia] = useState(true)
  const [zonaActiva, setZonaActiva] = useState<ZonaMapaId | null>('eeuu')
  const [viento, setViento] = useState(false)
  const [opacidad, setOpacidad] = useState(0.7)
  const [animando, setAnimando] = useState(false)
  const [cuadro, setCuadro] = useState<number | null>(null)
  const [area, setArea] = useState<AreaVisible | null>(null)
  const [consulta, setConsulta] = useState<ConsultaPunto | null>(null)
  const [ahora, setAhora] = useState(() => Date.now())
  const [refresco, setRefresco] = useState(0)
  const [tamano, setTamano] = useState({ ancho: 1024, alto: 720 })
  const [pantallaNativa, setPantallaNativa] = useState(false)
  const [pantallaCss, setPantallaCss] = useState(false)
  const [ciclonesOn, setCiclonesOn] = useState(false)
  const [capasColapsadas, setCapasColapsadas] = useState(false)
  const [zonasColapsadas, setZonasColapsadas] = useState(false)

  const resumenCapas = useMemo(() => {
    const activas: string[] = []
    if (lluvia) activas.push('Lluvia')
    if (viento) activas.push('Viento')
    if (ciclonesOn) activas.push('Ciclones')
    return activas.length > 0 ? activas.join(' · ') : 'Sin capas'
  }, [lluvia, viento, ciclonesOn])

  const etiquetaZonaActiva = useMemo(
    () => ZONAS_MAPA.find((z) => z.id === zonaActiva)?.etiqueta ?? null,
    [zonaActiva],
  )

  const compacto = tamano.ancho < ANCHO_COMPACTO
  const enPantalla = pantallaNativa || pantallaCss

  useEffect(() => {
    const reloj = setInterval(() => setAhora(Date.now()), 30_000)
    const datos = setInterval(() => setRefresco((n) => n + 1), REFRESCO_LLUVIA_MS)
    return () => {
      clearInterval(reloj)
      clearInterval(datos)
    }
  }, [])

  // El tamaño del mapa cambia con la ventana, la pantalla completa o el panel lateral.
  useEffect(() => {
    const el = lienzoRef.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const obs = new ResizeObserver(([e]) => {
      const ancho = Math.round(e.contentRect.width)
      const alto = Math.round(e.contentRect.height)
      setTamano((prev) => (prev.ancho === ancho && prev.alto === alto ? prev : { ancho, alto }))
      mapa?.invalidateSize({ pan: false })
    })
    obs.observe(el)
    return () => obs.disconnect()
  }, [mapa])

  // ---- Pantalla completa (API nativa; en iPhone, que no la tiene, se simula con CSS) ----
  useEffect(() => {
    const cambio = () => setPantallaNativa(document.fullscreenElement === raiz.current)
    document.addEventListener('fullscreenchange', cambio)
    return () => document.removeEventListener('fullscreenchange', cambio)
  }, [])

  const alternarPantalla = useCallback(async () => {
    if (document.fullscreenElement) {
      await document.exitFullscreen()
      return
    }
    if (pantallaCss) {
      setPantallaCss(false)
      return
    }
    const el = raiz.current
    if (el && document.fullscreenEnabled) {
      try {
        await el.requestFullscreen({ navigationUI: 'hide' })
        return
      } catch {
        /* sin permiso: se usa el modo CSS */
      }
    }
    setPantallaCss(true)
  }, [pantallaCss])

  // ---- Fuente de lluvia según el centro del mapa ----
  const centro = area ? { lat: (area.norte + area.sur) / 2, lon: (area.este + area.oeste) / 2 } : null
  const fuente: FuenteLluvia = !centro || radarCubrePunto(centro.lat, centro.lon) ? 'radar' : 'satelite'
  const esRadar = fuente === 'radar'

  const tiempos = useFetch(
    lluvia ? `${fuente}:${refresco}` : null,
    esRadar ? getTiemposRadar : getTiemposSatelite,
  )
  const listaTiempos = tiempos.estado.status === 'ready' ? tiempos.estado.data : []
  const indice = listaTiempos.length === 0 ? -1 : Math.min(cuadro ?? listaTiempos.length - 1, listaTiempos.length - 1)
  const tiempoActual = indice >= 0 ? listaTiempos[indice] : null
  const ultimoTiempo = listaTiempos.at(-1) ?? null
  const vigencia = esRadar ? RADAR_VIGENCIA_MS : SATELITE_VIGENCIA_MS
  const lluviaVieja = ultimoTiempo !== null && ahora - Date.parse(ultimoTiempo) > vigencia

  // Al cambiar de fuente se vuelve a la imagen más reciente.
  const [fuenteAnterior, setFuenteAnterior] = useState(fuente)
  if (fuente !== fuenteAnterior) {
    setFuenteAnterior(fuente)
    setCuadro(null)
    setAnimando(false)
  }

  useEffect(() => {
    if (!animando || listaTiempos.length < 2) return
    const n = listaTiempos.length
    const id = setInterval(() => setCuadro((c) => ((c ?? n - 1) + 1) % n), PASO_ANIMACION_MS)
    return () => clearInterval(id)
  }, [animando, listaTiempos.length])

  const valorLluvia = useFetch(
    consulta?.lluvia ? `valor:${consulta.lluvia.fuente}:${consulta.lat},${consulta.lon},${consulta.lluvia.tiempo}` : null,
    (s) => {
      const { lat, lon, lluvia: l } = consulta!
      return l!.fuente === 'radar' ? getValorRadar(lat, lon, l!.tiempo, s) : getValorSatelite(lat, lon, l!.tiempo, s)
    },
  )

  const lonConsulta = consulta ? Number(lonNormal(consulta.lon).toFixed(4)) : null
  const lugarPunto = useFetch(
    consulta && lonConsulta !== null ? `lugar:${consulta.lat.toFixed(3)},${lonConsulta.toFixed(3)}` : null,
    (s) => getLugarMapa(consulta!.lat, lonConsulta!, s),
  )

  // ---- Viento ----
  const claveViento = viento && area ? `viento:${area.norte},${area.sur},${area.este},${area.oeste}` : null
  const vientoDatos = useFetch(claveViento, (s) => getViento(area!, PUNTOS_VIENTO, s))

  // Mientras se carga el área nueva se sigue animando el viento anterior.
  const [ultimoViento, setUltimoViento] = useState<RespuestaViento | null>(null)
  if (vientoDatos.estado.status === 'ready' && vientoDatos.estado.data !== ultimoViento) {
    setUltimoViento(vientoDatos.estado.data)
  }
  const vientoVisible = viento && vientoDatos.estado.status !== 'error' ? ultimoViento : null
  const vientoPunto = consulta && vientoVisible ? puntoMasCercano(vientoVisible.puntos, consulta.lat, consulta.lon) : null

  // ---- Ciclones: se consultan siempre (caché de 10 min) para avisar aunque la capa esté apagada ----
  const ciclonesDatos = useFetch(`ciclones:${Math.floor(refresco / 2)}`, getCiclones)
  const listaCiclones = ciclonesDatos.estado.status === 'ready' ? ciclonesDatos.estado.data.ciclones : []
  const masFuerte = listaCiclones[0] ?? null

  const verCiclones = () => {
    setCiclonesOn(true)
    if (masFuerte && mapa) mapa.flyTo([masFuerte.actual.lat, masFuerte.actual.lon], Math.max(mapa.getZoom(), 4), { animate: !reducido })
  }


  // ---- Interacción ----
  const actualizarArea = useCallback((a: AreaVisible) => setArea((prev) => (mismaArea(prev, a) ? prev : a)), [])
  const limpiarZona = useCallback(() => setZonaActiva(null), [])

  const irAZona = (id: ZonaMapaId) => {
    const z = ZONAS_MAPA.find((item) => item.id === id)
    if (!z || !mapa) return
    setZonaActiva(id)
    setConsulta(null)
    mapa.flyToBounds(z.limites, { padding: [24, 24], animate: !reducido })
  }

  const alClic = (latlng: L.LatLng) => {
    const lat = Number(latlng.lat.toFixed(4))
    const lon = Number(latlng.lng.toFixed(4))
    // Con el radar no se informa "sin lluvia" fuera de su cobertura: se avisa que ahí no hay dato.
    const lluviaAplica = lluvia && tiempoActual !== null && (fuente === 'satelite' || radarCubrePunto(lat, lon))
    const fueraRadar = lluvia && tiempoActual !== null && !lluviaAplica
    if (!lluviaAplica && !fueraRadar && !viento && !onVerPronostico) {
      setConsulta(null)
      return
    }
    setConsulta({
      lat,
      lon,
      lluvia: lluviaAplica ? { fuente, tiempo: tiempoActual } : null,
      fueraRadar,
      ciclon: null,
    })
    encuadrarPunto(latlng)
  }

  // Atajos: Escape cierra la tarjeta (y el modo CSS); F alterna pantalla completa.
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return
      if (e.key === 'Escape') {
        setConsulta(null)
        setPantallaCss(false)
      } else if (e.ctrlKey || e.metaKey || e.altKey) {
        return
      } else if (e.key === 'f' || e.key === 'F') {
        void alternarPantalla()
      } else if (e.key === '+' || e.key === '=') {
        mapa?.zoomIn()
      } else if (e.key === '-') {
        mapa?.zoomOut()
      }
    }
    window.addEventListener('keydown', tecla)
    return () => window.removeEventListener('keydown', tecla)
  }, [alternarPantalla, mapa])

  const sinCapas = !lluvia && !viento && !ciclonesOn
  const elegirSinCapas = () => {
    setLluvia(false)
    setViento(false)
    setCiclonesOn(false)
    setAnimando(false)
    setConsulta(null)
  }
  const alternarLluvia = () => {
    setLluvia((v) => !v)
    setAnimando(false)
    setConsulta(null)
  }
  const alternarAnimacion = () => {
    setConsulta(null)
    setAnimando((v) => !v)
  }

  const verLinea = lluvia && tiempoActual !== null
  const altoTarjeta = Math.max(160, tamano.alto - 150)
  const anchoTarjeta = Math.min(260, tamano.ancho - 40)

  const consultaLat = consulta?.lat ?? null
  const consultaLon = consulta?.lon ?? null
  const posicionPunto = useMemo<L.LatLngTuple | null>(
    () => (consultaLat !== null && consultaLon !== null ? [consultaLat, consultaLon] : null),
    [consultaLat, consultaLon],
  )
  const eventosPopup = useMemo<L.LeafletEventHandlerFnMap>(() => ({
    remove: () => setConsulta(null),
  }), [])

  const encuadrarPunto = (latlng: L.LatLng) => {
    if (!mapa) return
    const p = mapa.latLngToContainerPoint(latlng)
    const size = mapa.getSize()
    if (compacto) {
      // En celular la hoja inferior tapa la parte baja: deja el punto en el tramo visible superior.
      const destinoMax = size.y * 0.28
      const destinoMin = 88
      if (p.y > destinoMax) mapa.panBy([0, p.y - destinoMax], { animate: !reducido })
      else if (p.y < destinoMin) mapa.panBy([0, p.y - destinoMin], { animate: !reducido })
      return
    }
    // En escritorio solo encuadra una vez al tocar cerca de un borde; luego deja mover el mapa libremente.
    const margenX = Math.min(180, size.x * 0.3)
    const margenArriba = Math.min(280, size.y * 0.55)
    const margenAbajo = verLinea ? 128 : 32
    let dx = 0
    let dy = 0
    if (p.x < margenX) dx = p.x - margenX
    else if (p.x > size.x - margenX) dx = p.x - (size.x - margenX)
    if (p.y < margenArriba) dy = p.y - margenArriba
    else if (p.y > size.y - margenAbajo) dy = p.y - (size.y - margenAbajo)
    if (dx !== 0 || dy !== 0) mapa.panBy([dx, dy], { animate: !reducido })
  }

  const elegirCiclon = (c: Ciclon, lon: number) => {
    setConsulta({ lat: c.actual.lat, lon, lluvia: null, fueraRadar: false, ciclon: c })
    encuadrarPunto(L.latLng(c.actual.lat, lon))
  }

  const coordsTexto = consulta ? coordenadas(consulta.lat, consulta.lon) : ''
  const lugarData = lugarPunto.estado.status === 'ready' && lugarPunto.estado.data.encontrado
    ? lugarPunto.estado.data
    : null
  const nombreUbicacion = lugarData
    ? [lugarData.nombre, lugarData.region, lugarData.pais].filter(Boolean).join(', ')
    : null

  const cuerpoPunto = consulta && (
    <div className="punto__cuerpo">
      <div className="punto__lugar">
        <MapPin size={15} className="punto__lugar-ic" aria-hidden="true" />
        <div className="punto__lugar-texto">
          {lugarPunto.estado.status === 'loading' && (
            <span className="punto__lugar-nombre">Identificando lugar…</span>
          )}
          {lugarPunto.estado.status === 'ready' && nombreUbicacion && (
            <strong className="punto__lugar-nombre">{nombreUbicacion}</strong>
          )}
          {lugarPunto.estado.status === 'ready' && !nombreUbicacion && (
            <strong className="punto__lugar-nombre">{coordsTexto}</strong>
          )}
          {lugarPunto.estado.status === 'error' && (
            <strong className="punto__lugar-nombre">{coordsTexto}</strong>
          )}
          {(lugarPunto.estado.status === 'loading' || nombreUbicacion) && (
            <span className="punto__coords">{coordsTexto}</span>
          )}
          {lugarPunto.estado.status === 'ready' && !nombreUbicacion && (
            <span className="punto__coords">Zona sin localidad registrada</span>
          )}
          {lugarPunto.estado.status === 'error' && (
            <span className="punto__coords">No se pudo identificar el nombre del lugar</span>
          )}
        </div>
      </div>
      {consulta.lluvia && (
        <SeccionLluvia
          fuente={consulta.lluvia.fuente}
          valor={valorLluvia.estado.status === 'ready' ? valorLluvia.estado.data : null}
          cargando={valorLluvia.estado.status === 'loading'}
          error={valorLluvia.estado.status === 'error'}
          tiempo={consulta.lluvia.tiempo}
          ahora={ahora}
        />
      )}
      {consulta.fueraRadar && <SeccionFueraRadar />}
      {consulta.ciclon && <SeccionCiclon c={consulta.ciclon} ahora={ahora} />}
      {viento && !consulta.ciclon && <SeccionViento punto={vientoPunto} />}
      {onVerPronostico && (
        <div className="punto__accion-wrap">
          <button
            type="button"
            className="btn btn--primary punto__ver-pronostico"
            onClick={() => onVerPronostico({
              id: consulta.ciclon
                ? `ciclon:${consulta.ciclon.id}`
                : `mapa:${consulta.lat.toFixed(3)},${lonNormal(consulta.lon).toFixed(3)}`,
              nombre: lugarData?.nombre ?? (consulta.ciclon ? `Ciclón ${consulta.ciclon.nombre}` : coordsTexto),
              region: lugarData?.region || (consulta.ciclon ? coordsTexto : undefined),
              pais: lugarData?.pais || consulta.ciclon?.agencia || undefined,
              codigoPais: lugarData?.codigoPais || undefined,
              lat: consulta.lat,
              lon: Number(lonNormal(consulta.lon).toFixed(4)),
            }, consulta.ciclon ?? undefined)}
          >
            {consulta.ciclon
              ? <><Tornado size={16} aria-hidden="true" /> Ver seguimiento del ciclón</>
              : <><Umbrella size={16} aria-hidden="true" /> Ver pronóstico de este lugar</>}
          </button>
        </div>
      )}
    </div>
  )

  const clasesRaiz = ['mapa', compacto && 'mapa--compacto', enPantalla && 'mapa--pantalla', pantallaCss && 'mapa--pantalla-css']
    .filter(Boolean).join(' ')

  return (
    <div ref={raiz} className={clasesRaiz}>
      <div ref={lienzoRef} className="mapa__canvas">
        <MapContainer
          ref={setMapa}
          center={CENTRO}
          zoom={ZOOM_INICIAL}
          minZoom={2}
          maxZoom={11}
          maxBounds={LIMITES_MUNDO}
          maxBoundsViscosity={1}
          worldCopyJump
          zoomControl={false}
          className="mapa__leaflet"
        >
          <TileLayer url={OSM_URL} attribution={OSM_ATRIBUCION} maxZoom={19} className="mapa__base" />
          <CapaMares />
          <EventosMapa onArea={actualizarArea} onDrag={limpiarZona} onClick={alClic} />

          {lluvia && esRadar && <Atribucion texto={RADAR_ATRIBUCION} />}
          {lluvia && esRadar && listaTiempos.map((t, i) => {
            if (!animando && i !== indice) return null
            return (
              <WMSTileLayer
                key={`r:${t}`}
                url={RADAR_WMS}
                params={paramsRadarDe(t)}
                opacity={i === indice ? opacidad : 0}
                zIndex={10}
                className="mapa__radar"
              />
            )
          })}

          {lluvia && !esRadar && <Atribucion texto={SATELITE_ATRIBUCION} />}
          {lluvia && !esRadar && listaTiempos.map((t, i) => {
            if (!animando && i !== indice) return null
            return <CapaSatelite key={`s:${t}`} tiempo={t} opacidad={i === indice ? opacidad : 0} />
          })}

          {viento && <Atribucion texto={VIENTO_ATRIBUCION} />}
          {vientoVisible && <CapaParticulas datos={vientoVisible} estatico={reducido} />}

          {ciclonesOn && <Atribucion texto={CICLONES_ATRIBUCION} />}
          {ciclonesOn && <CapaCiclones ciclones={listaCiclones} onElegir={elegirCiclon} />}

          {posicionPunto && compacto && (
            <CircleMarker
              center={posicionPunto}
              radius={8}
              pathOptions={MARCADOR_PUNTO_OPCIONES}
              interactive={false}
            />
          )}

          {posicionPunto && !compacto && (
            <Popup
              key={`${posicionPunto[0]},${posicionPunto[1]}`}
              position={posicionPunto}
              className="punto"
              minWidth={anchoTarjeta}
              maxWidth={Math.max(anchoTarjeta, 300)}
              maxHeight={altoTarjeta}
              autoPan={false}
              closeOnClick={false}
              eventHandlers={eventosPopup}
            >
              {cuerpoPunto}
            </Popup>
          )}
        </MapContainer>

        {/* Arriba a la izquierda: capas y avisos */}
        <div className="mapa__arriba">
          <div
            className={`mapa-panel mapa-capas${capasColapsadas ? ' mapa-capas--colapsada' : ''}`}
            role="toolbar"
            aria-label="Capas del mapa"
          >
            <div className="mapa-capas__fila">
              <ContenidoPlegable
                abierto={!capasColapsadas}
                eje={compacto ? 'y' : 'x'}
                reducido={reducido}
                className="mapa-capas__cuerpo"
              >
                <div id="mapa-capas-contenido" className="mapa-seg" role="group" aria-label="Capas visibles">
                  <BotonTip
                    tip="Ocultar capas"
                    lado="bottom"
                    limite={LIMITE_TIP}
                    className="mapa-seg__btn"
                    aria-label="Sin capas"
                    aria-pressed={sinCapas}
                    onClick={elegirSinCapas}
                  >
                    <EyeOff size={16} aria-hidden="true" /> <span className="mapa-seg__txt">Sin capas</span>
                  </BotonTip>
                  <BotonTip
                    tip={esRadar ? 'Lluvia: radar NOAA (EE. UU.)' : 'Lluvia: satélite NASA (mundial)'}
                    lado="bottom"
                    limite={LIMITE_TIP}
                    className="mapa-seg__btn"
                    aria-label="Lluvia"
                    aria-pressed={lluvia}
                    onClick={alternarLluvia}
                  >
                    <CloudRain size={16} aria-hidden="true" /> <span className="mapa-seg__txt">Lluvia</span>
                  </BotonTip>
                  <BotonTip
                    tip="Viento en movimiento (Open-Meteo)"
                    lado="bottom"
                    limite={LIMITE_TIP}
                    className="mapa-seg__btn"
                    aria-label="Viento"
                    aria-pressed={viento}
                    onClick={() => setViento((v) => !v)}
                  >
                    <Wind size={16} aria-hidden="true" /> <span className="mapa-seg__txt">Viento</span>
                  </BotonTip>
                  <BotonTip
                    tip={listaCiclones.length > 0
                      ? `Ciclones tropicales: ${listaCiclones.length} activo${listaCiclones.length === 1 ? '' : 's'}`
                      : 'Ciclones tropicales (GDACS)'}
                    lado="bottom"
                    limite={LIMITE_TIP}
                    className="mapa-seg__btn"
                    aria-label="Ciclones"
                    aria-pressed={ciclonesOn}
                    onClick={() => {
                      setCiclonesOn((v) => !v)
                      setConsulta(null)
                    }}
                  >
                    <Tornado size={16} aria-hidden="true" /> <span className="mapa-seg__txt">Ciclones</span>
                    {listaCiclones.length > 0 && <span className="mapa-seg__cuenta" aria-hidden="true">{listaCiclones.length}</span>}
                  </BotonTip>
                </div>
              </ContenidoPlegable>

              <BotonTip
                tip={capasColapsadas ? 'Mostrar capas del mapa' : 'Ocultar capas del mapa'}
                lado="bottom"
                limite={LIMITE_TIP}
                className="mapa-plegar__btn"
                aria-label={capasColapsadas ? `Mostrar capas del mapa (${resumenCapas})` : 'Ocultar capas del mapa'}
                aria-expanded={!capasColapsadas}
                aria-controls={!capasColapsadas ? 'mapa-capas-contenido' : undefined}
                onClick={() => setCapasColapsadas((v) => !v)}
              >
                <EtiquetaPliegue visible={capasColapsadas || compacto} reducido={reducido} retardo={compacto ? 0 : 0.12} conPadding>
                  <Layers size={16} aria-hidden="true" />
                  <span className="mapa-plegar__titulo">Capas</span>
                  <EtiquetaPliegue visible={capasColapsadas} reducido={reducido} retardo={0.1}>
                    <span className="mapa-plegar__resumen">{resumenCapas}</span>
                  </EtiquetaPliegue>
                </EtiquetaPliegue>
                <span className="mapa-plegar__flecha-caja" aria-hidden="true">
                  <ChevronDown
                    size={16}
                    className={`mapa-plegar__flecha${!capasColapsadas ? ' mapa-plegar__flecha--abierta' : ''}`}
                  />
                </span>
              </BotonTip>
            </div>

            <ContenidoPlegable abierto={!capasColapsadas && lluvia} eje="y" sinRetardo reducido={reducido} className="mapa-opacidad__cuerpo">
              <label className="mapa-opacidad">
                <span>Opacidad</span>
                <input
                  type="range"
                  className="mapa-rango"
                  min={0.2}
                  max={1}
                  step={0.05}
                  value={opacidad}
                  onChange={(e) => setOpacidad(Number(e.target.value))}
                  aria-label="Opacidad de la lluvia"
                  aria-valuetext={`${Math.round(opacidad * 100)} %`}
                  style={progreso(((opacidad - 0.2) / 0.8) * 100)}
                />
                <output>{Math.round(opacidad * 100)}%</output>
              </label>
            </ContenidoPlegable>
          </div>

          <div
            className={`mapa-panel mapa-zonas${zonasColapsadas ? ' mapa-zonas--colapsada' : ''}`}
            role="group"
            aria-label="Zonas del mapa"
          >
            <ContenidoPlegable abierto={!zonasColapsadas} eje="x" reducido={reducido} className="mapa-zonas__cuerpo">
              <div id="mapa-zonas-contenido" className="mapa-zonas__lista">
                {ZONAS_MAPA.map((z) => (
                  <button
                    key={z.id}
                    type="button"
                    className="mapa-zonas__btn"
                    aria-pressed={zonaActiva === z.id}
                    onClick={() => irAZona(z.id)}
                  >
                    {z.etiqueta}
                  </button>
                ))}
              </div>
            </ContenidoPlegable>
            <BotonTip
              tip={zonasColapsadas ? 'Mostrar zonas del mapa' : 'Ocultar zonas del mapa'}
              lado="bottom"
              limite={LIMITE_TIP}
              className="mapa-plegar__btn"
              aria-label={zonasColapsadas
                ? `Mostrar zonas del mapa${etiquetaZonaActiva ? ` (${etiquetaZonaActiva})` : ''}`
                : 'Ocultar zonas del mapa'}
              aria-expanded={!zonasColapsadas}
              aria-controls={!zonasColapsadas ? 'mapa-zonas-contenido' : undefined}
              onClick={() => setZonasColapsadas((v) => !v)}
            >
              <EtiquetaPliegue visible={zonasColapsadas} reducido={reducido} retardo={0.12} conPadding>
                <Globe size={16} aria-hidden="true" />
                <span className="mapa-plegar__titulo">Zonas</span>
                {etiquetaZonaActiva && <span className="mapa-plegar__resumen">{etiquetaZonaActiva}</span>}
              </EtiquetaPliegue>
              <span className="mapa-plegar__flecha-caja" aria-hidden="true">
                <ChevronDown
                  size={16}
                  className={`mapa-plegar__flecha${!zonasColapsadas ? ' mapa-plegar__flecha--abierta' : ''}`}
                />
              </span>
            </BotonTip>
          </div>

          <div className="mapa__avisos" aria-live="polite">
            {!sinCapas && masFuerte && !ciclonesOn && (
              <button type="button" className="mapa-aviso mapa-aviso--ciclon" onClick={verCiclones}>
                <Tornado size={16} aria-hidden="true" />
                <span>
                  {listaCiclones.length === 1 ? 'Ciclón activo: ' : `${listaCiclones.length} ciclones activos · `}
                  <strong>{masFuerte.nombre}</strong> ({nombreCategoria(masFuerte.categoria, masFuerte.actual.lat, masFuerte.actual.lon)})
                </span>
                <span className="mapa-aviso__ver">Ver</span>
              </button>
            )}
            {ciclonesOn && ciclonesDatos.estado.status === 'loading' && (
              <p className="mapa-aviso"><LoaderCircle size={16} className="mapa__girar" aria-hidden="true" /> Buscando ciclones…</p>
            )}
            {ciclonesOn && ciclonesDatos.estado.status === 'error' && (
              <div className="mapa-aviso mapa-aviso--error" role="alert">
                <CircleAlert size={16} aria-hidden="true" />
                <span title={ciclonesDatos.estado.message}>No se pudo consultar GDACS.</span>
                <button type="button" className="mapa-aviso__btn" onClick={ciclonesDatos.reintentar}>
                  <RefreshCw size={14} aria-hidden="true" /> Reintentar
                </button>
              </div>
            )}
            {ciclonesOn && ciclonesDatos.estado.status === 'ready' && listaCiclones.length === 0 && (
              <p className="mapa-aviso" role="status">
                <Tornado size={16} aria-hidden="true" /> Sin ciclones tropicales activos en el mundo ahora.
              </p>
            )}
            {lluvia && tiempos.estado.status === 'loading' && (
              <p className="mapa-aviso"><LoaderCircle size={16} className="mapa__girar" aria-hidden="true" /> Cargando lluvia…</p>
            )}
            {lluvia && tiempos.estado.status === 'error' && (
              <div className="mapa-aviso mapa-aviso--error" role="alert">
                <CircleAlert size={16} aria-hidden="true" />
                <span title={tiempos.estado.message}>
                  No se pudo cargar la lluvia {esRadar ? 'del radar de NOAA' : 'satelital de NASA'}.
                </span>
                <button type="button" className="mapa-aviso__btn" onClick={tiempos.reintentar}>
                  <RefreshCw size={14} aria-hidden="true" /> Reintentar
                </button>
              </div>
            )}
            {viento && vientoDatos.estado.status === 'loading' && (
              <p className="mapa-aviso"><LoaderCircle size={16} className="mapa__girar" aria-hidden="true" /> Cargando viento…</p>
            )}
            {viento && vientoDatos.estado.status === 'error' && (
              <div className="mapa-aviso mapa-aviso--error" role="alert">
                <CircleAlert size={16} aria-hidden="true" />
                <span title={vientoDatos.estado.message}>No se pudo cargar el viento de {VIENTO_FUENTE}.</span>
                <button type="button" className="mapa-aviso__btn" onClick={vientoDatos.reintentar}>
                  <RefreshCw size={14} aria-hidden="true" /> Reintentar
                </button>
              </div>
            )}
            {viento && vientoDatos.estado.status === 'ready' && vientoDatos.estado.data.puntos.length === 0 && (
              <p className="mapa-aviso" role="status">Sin datos de viento para esta zona.</p>
            )}
          </div>
        </div>

        {/* Arriba a la derecha: zoom y pantalla completa */}
        <div className="mapa-panel mapa-controles" role="group" aria-label="Controles del mapa">
          <BotonTip tip="Acercar" lado="left" atajo="+" limite={LIMITE_TIP} className="mapa-controles__btn" onClick={() => mapa?.zoomIn()}>
            <Plus size={18} aria-hidden="true" />
          </BotonTip>
          <BotonTip tip="Alejar" lado="left" atajo="−" limite={LIMITE_TIP} className="mapa-controles__btn" onClick={() => mapa?.zoomOut()}>
            <Minus size={18} aria-hidden="true" />
          </BotonTip>
          <BotonTip
            tip={enPantalla ? 'Salir de pantalla completa' : 'Pantalla completa'}
            lado="left"
            atajo="F"
            limite={LIMITE_TIP}
            className="mapa-controles__btn"
            aria-pressed={enPantalla}
            onClick={() => void alternarPantalla()}
          >
            {enPantalla ? <Minimize size={18} aria-hidden="true" /> : <Maximize size={18} aria-hidden="true" />}
          </BotonTip>
        </div>

        {/* Abajo: leyendas y línea de tiempo */}
        <div className={`mapa__abajo${consulta && compacto ? ' mapa__abajo--oculto' : ''}`}>
          {(lluvia || viento || (ciclonesOn && listaCiclones.length > 0)) && (
            <div className="mapa__leyendas">
              {lluvia && esRadar && (
                <Leyenda
                  titulo="Lluvia · radar"
                  colores={LEYENDA_RADAR.map((n) => n.color)}
                  etiquetas={LEYENDA_RADAR.map((n) => n.etiqueta)}
                  extremos={['Llovizna', 'Moderada', 'Tormenta']}
                />
              )}
              {lluvia && !esRadar && (
                <Leyenda
                  titulo="Lluvia · satélite"
                  colores={LEYENDA_RADAR.map((n) => n.color)}
                  etiquetas={LEYENDA_RADAR.map((n) => n.etiqueta)}
                  extremos={['Llovizna', 'Moderada', 'Tormenta']}
                />
              )}
              {viento && (
                <Leyenda
                  titulo="Viento · km/h"
                  colores={LEYENDA_VIENTO.map((n) => n.color)}
                  etiquetas={LEYENDA_VIENTO.map((n) => `${n.etiqueta} km/h`)}
                  extremos={['0', '20', '40', '60+']}
                />
              )}
              {ciclonesOn && listaCiclones.length > 0 && (
                <Leyenda
                  titulo="Ciclones · categoría"
                  colores={ORDEN_CATEGORIAS.map((c) => COLOR_CATEGORIA[c])}
                  etiquetas={ORDEN_CATEGORIAS.map((c) => nombreCategoria(c, 20, -60))}
                  extremos={['DT', 'TT', '1', '3', '5']}
                />
              )}
            </div>
          )}

          {verLinea && (
            <div className={`mapa-panel mapa-linea${animando ? ' mapa-linea--animando' : ''}`}>
              <BotonTip
                tip={animando ? 'Pausar' : esRadar ? 'Animar últimos 30 min' : 'Animar últimas 4 h'}
                limite={LIMITE_TIP}
                className="mapa-linea__play"
                onClick={alternarAnimacion}
                disabled={listaTiempos.length < 2}
              >
                {animando ? <Pause size={18} aria-hidden="true" /> : <Play size={18} aria-hidden="true" />}
              </BotonTip>
              <div className="mapa-linea__pista">
                <div className="mapa-linea__info" aria-live={animando ? 'off' : 'polite'}>
                  <strong>{horaDe(tiempoActual)}</strong>
                  <span>{hace(tiempoActual, ahora)}</span>
                  {lluviaVieja && <span className="mapa-linea__badge">Desactualizada</span>}
                  {!lluviaVieja && esRadar && indice === listaTiempos.length - 1 && (
                    <span className="mapa-linea__badge mapa-linea__badge--ok">En vivo</span>
                  )}
                  {!lluviaVieja && esRadar && indice !== listaTiempos.length - 1 && (
                    <span className="mapa-linea__badge mapa-linea__badge--archivo">Historial</span>
                  )}
                  {!lluviaVieja && !esRadar && <span className="mapa-linea__badge mapa-linea__badge--info">Con retraso</span>}
                </div>
                <input
                  type="range"
                  className="mapa-rango"
                  min={0}
                  max={Math.max(listaTiempos.length - 1, 0)}
                  step={1}
                  value={indice}
                  onChange={(e) => {
                    setAnimando(false)
                    setConsulta(null)
                    setCuadro(Number(e.target.value))
                  }}
                  aria-label="Imagen de lluvia"
                  aria-valuetext={horaDe(tiempoActual)}
                  style={progreso(listaTiempos.length > 1 ? (indice / (listaTiempos.length - 1)) * 100 : 100)}
                />
                <div className="mapa-linea__pie">
                  <span className="mapa-linea__extremo">{horaDe(listaTiempos[0])}</span>
                  <span className="mapa-linea__fuente">
                    {esRadar ? <CloudRain size={12} aria-hidden="true" /> : <Satellite size={12} aria-hidden="true" />}
                    {esRadar ? 'Radar NOAA · EE. UU.' : 'Satélite NASA · mundial'}
                    <BotonTip
                      tip={esRadar
                        ? 'Radar de alta resolución, casi en vivo. Solo cubre EE. UU. continental.'
                        : 'Fuera de EE. UU. no hay radar público y abierto: se muestra la lluvia estimada por satélite de NASA (unos 10 km de detalle y 4 a 6 h de retraso).'}
                      lado="top"
                      limite={LIMITE_TIP}
                      className="mapa-linea__info-btn"
                      aria-label="Sobre la fuente de lluvia"
                    >
                      <Info size={13} aria-hidden="true" />
                    </BotonTip>
                  </span>
                  <span className="mapa-linea__extremo">{horaDe(listaTiempos[listaTiempos.length - 1])}</span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Celular: la tarjeta del punto sale como hoja inferior en vez de globo */}
        {consulta && compacto && (
          <div
            className="mapa-hoja"
            role="dialog"
            aria-label="Detalle del punto"
            onPointerDown={(e) => e.stopPropagation()}
            onWheel={(e) => e.stopPropagation()}
          >
            <span className="mapa-hoja__asa" aria-hidden="true" />
            <BotonTip tip="Cerrar" lado="left" limite={LIMITE_TIP} className="mapa-hoja__cerrar" onClick={() => setConsulta(null)}>
              <X size={18} aria-hidden="true" />
            </BotonTip>
            {cuerpoPunto}
          </div>
        )}
      </div>
    </div>
  )
}
