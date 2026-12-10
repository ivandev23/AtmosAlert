import 'leaflet/dist/leaflet.css'
import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import L from 'leaflet'
import {
  CircleMarker, MapContainer, Popup, TileLayer, WMSTileLayer, useMap, useMapEvents,
} from 'react-leaflet'
import { useReducedMotion } from 'motion/react'
import {
  CircleAlert, CloudRain, Droplets, ExternalLink, EyeOff, Info, LoaderCircle, MapPin, Maximize, Minimize, Minus,
  Pause, Play, Plus, RefreshCw, Satellite, Tornado, Umbrella, Wind, X,
} from 'lucide-react'
import type {
  Ciclon, LluviaMapaPunto, RespuestaLluviaMapa, RespuestaViento, Ubicacion, VientoPunto,
} from '../../types'
import { getCiclones, getMapaLluvia, getViento, type AreaVisible } from '../../services/api'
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
import {
  LEYENDA_LLUVIA_MODELO, LLUVIA_MODELO_ATRIBUCION, LLUVIA_MODELO_FUENTE, ZONAS_MAPA,
  dibujarCapaLluviaModelo, intensidadLluviaModelo, type ZonaMapaId,
} from '../../lib/lluviaMapa'
import { LEYENDA_VIENTO, VIENTO_ATRIBUCION, VIENTO_FUENTE, nivelViento, puntoCardinal } from '../../lib/viento'
import { MotorParticulas, crearCampo, crearRejilla } from '../../lib/particulas'
import { CapaLluviaSatelite } from '../../lib/lluviaSatelite'
import { BotonTip } from '../ui/Tooltip'
import { CapaCiclones } from './CapaCiclones'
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
const DEBOUNCE_AREA_MS = 350
const PUNTOS_VIENTO = 100
const PUNTOS_LLUVIA = 100
/** Separación (px) de las celdas del campo de viento en pantalla. */
const CELDA_CAMPO = 8
/** Por debajo de este ancho del mapa se usa el diseño compacto (hoja inferior, solo íconos). */
const ANCHO_COMPACTO = 560
/** Márgenes al encajar la tarjeta: abajo se reserva la línea de tiempo y las leyendas. */
const PADDING_TARJETA_ARRIBA: L.PointTuple = [16, 16]
const PADDING_TARJETA_ABAJO: L.PointTuple = [16, 120]
const LIMITE_TIP = '.mapa__canvas'

/**
 * Fuente de la capa de lluvia:
 * - radar: NOAA, alta resolución y casi en vivo, solo EE. UU. continental.
 * - pronostico: Open-Meteo, modelo numérico por cuadrícula fuera de EE. UU.
 * - satelite: NASA GPM IMERG, todo el mundo, más gruesa y con ~4-6 h de retraso.
 */
type FuenteLluvia = 'radar' | 'pronostico' | 'satelite'

interface ConsultaPunto {
  lat: number
  lon: number
  /** Fuente e imagen (o sello de tiempo) de lluvia al momento del toque; null si no aplica. */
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
  const map = useMapEvents({
    dragstart: () => onDrag(),
    moveend: () => onArea(leerArea(map)),
    resize: () => onArea(leerArea(map)),
    click: (e) => onClick(e.latlng),
  })
  useEffect(() => onArea(leerArea(map)), [map, onArea])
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
      attribution: SATELITE_ATRIBUCION,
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

/** Pronóstico de lluvia (Open-Meteo) dibujado sobre un canvas interpolado de la cuadrícula. */
function CapaLluviaModelo({ datos, opacidad }: { datos: RespuestaLluviaMapa; opacidad: number }) {
  const map = useMap()
  const lienzo = useRef<HTMLCanvasElement | null>(null)

  useEffect(() => {
    const panel = map.getPane('lluvia-modelo') ?? map.createPane('lluvia-modelo')
    panel.style.zIndex = '420'
    panel.style.pointerEvents = 'none'
    const canvas = L.DomUtil.create('canvas', 'mapa__lluvia-modelo', panel)
    lienzo.current = canvas
    return () => {
      canvas.remove()
      lienzo.current = null
    }
  }, [map])

  useEffect(() => {
    const canvas = lienzo.current
    if (!canvas) return

    const dibujar = () => {
      const { x, y } = map.getSize()
      L.DomUtil.setPosition(canvas, map.containerPointToLayerPoint([0, 0]))
      dibujarCapaLluviaModelo(canvas, x, y, datos.puntos, opacidad, (px, py) => {
        const ll = map.containerPointToLatLng([px, py])
        return [ll.lat, ll.lng]
      })
      canvas.style.visibility = 'visible'
    }
    const ocultar = () => {
      canvas.style.visibility = 'hidden'
    }

    dibujar()
    map.on('movestart zoomstart', ocultar)
    map.on('moveend resize', dibujar)
    return () => {
      map.off('movestart zoomstart', ocultar)
      map.off('moveend resize', dibujar)
    }
  }, [map, datos, opacidad])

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

function SeccionLluviaModelo({ punto, ahora }: { punto: LluviaMapaPunto | null; ahora: number }) {
  const intensidad = punto ? intensidadLluviaModelo(punto.precipitacionMmh) : null
  return (
    <Seccion icono={<Umbrella size={14} />} titulo="Pronóstico de lluvia" tipo="radar">
      {punto && intensidad ? (
        <>
          <div className="punto__principal">
            <span className="punto__valor">
              {punto.precipitacionMmh.toFixed(1)}<small> mm/h</small>
            </span>
            <span className="punto__pill">
              <i style={{ background: intensidad.color }} aria-hidden="true" />
              {intensidad.etiqueta}
            </span>
          </div>
          <dl className="punto__datos">
            <Dato etiqueta="Probabilidad" valor={`${Math.round(punto.probabilidadPct)}%`} />
            <Dato etiqueta="Hora del dato" valor={`${horaDe(punto.hora)} (${hace(punto.hora, ahora)})`} />
            <Dato etiqueta="Punto del modelo" valor={`${punto.lat.toFixed(2)}, ${punto.lon.toFixed(2)}`} />
          </dl>
          <p className="punto__fuente">Fuente: {LLUVIA_MODELO_FUENTE} (pronóstico numérico, no es radar)</p>
        </>
      ) : (
        <p className="punto__error">Sin datos del modelo de lluvia cerca de este punto.</p>
      )}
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

// ---------- Vista ----------

interface Props {
  onVerPronostico?: (u: Ubicacion) => void
}

export default function MapaClima({ onVerPronostico }: Props = {}) {
  const reducido = useReducedMotion() ?? false
  const raiz = useRef<HTMLDivElement>(null)
  const lienzoRef = useRef<HTMLDivElement>(null)
  const [mapa, setMapa] = useState<L.Map | null>(null)
  const [lluvia, setLluvia] = useState(true)
  const [fuenteFueraRadar, setFuenteFueraRadar] = useState<'pronostico' | 'satelite'>('pronostico')
  const [zonaActiva, setZonaActiva] = useState<ZonaMapaId | null>('eeuu')
  const [viento, setViento] = useState(false)
  const [opacidad, setOpacidad] = useState(0.7)
  const [animando, setAnimando] = useState(false)
  const [cuadro, setCuadro] = useState<number | null>(null)
  const [area, setArea] = useState<AreaVisible | null>(null)
  const [areaDebounced, setAreaDebounced] = useState<AreaVisible | null>(null)
  const [consulta, setConsulta] = useState<ConsultaPunto | null>(null)
  const [ahora, setAhora] = useState(() => Date.now())
  const [refresco, setRefresco] = useState(0)
  const [ancho, setAncho] = useState(1024)
  const [pantallaNativa, setPantallaNativa] = useState(false)
  const [pantallaCss, setPantallaCss] = useState(false)
  const [ciclonesOn, setCiclonesOn] = useState(false)

  useEffect(() => {
    if (!area) return
    const id = window.setTimeout(() => setAreaDebounced(area), DEBOUNCE_AREA_MS)
    return () => window.clearTimeout(id)
  }, [area])

  const compacto = ancho < ANCHO_COMPACTO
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
    if (!el) return
    const obs = new ResizeObserver(([e]) => {
      setAncho(e.contentRect.width)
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
  const fuente: FuenteLluvia = !centro || radarCubrePunto(centro.lat, centro.lon) ? 'radar' : fuenteFueraRadar
  const esRadar = fuente === 'radar'
  const esModelo = fuente === 'pronostico'
  const esSatelite = fuente === 'satelite'

  const tiempos = useFetch(
    lluvia && !esModelo ? `${fuente}:${refresco}` : null,
    esRadar ? getTiemposRadar : getTiemposSatelite,
  )
  const listaTiempos = tiempos.estado.status === 'ready' ? tiempos.estado.data : []
  const indice = listaTiempos.length === 0 ? -1 : Math.min(cuadro ?? listaTiempos.length - 1, listaTiempos.length - 1)
  const tiempoActual = indice >= 0 ? listaTiempos[indice] : null
  const ultimoTiempo = listaTiempos.at(-1) ?? null
  const vigencia = esRadar ? RADAR_VIGENCIA_MS : SATELITE_VIGENCIA_MS
  const lluviaVieja = ultimoTiempo !== null && ahora - Date.parse(ultimoTiempo) > vigencia

  // ---- Pronóstico de lluvia por cuadrícula (Open-Meteo, fuera de EE. UU., con debounce al mover) ----
  const claveLluviaModelo = lluvia && esModelo && areaDebounced
    ? `lluvia-modelo:${areaDebounced.norte},${areaDebounced.sur},${areaDebounced.este},${areaDebounced.oeste}:${Math.floor(refresco / 2)}`
    : null
  const lluviaModeloDatos = useFetch(claveLluviaModelo, (s) => getMapaLluvia(areaDebounced!, PUNTOS_LLUVIA, s))
  const [ultimoLluviaModelo, setUltimoLluviaModelo] = useState<RespuestaLluviaMapa | null>(null)
  if (lluviaModeloDatos.estado.status === 'ready' && lluviaModeloDatos.estado.data !== ultimoLluviaModelo) {
    setUltimoLluviaModelo(lluviaModeloDatos.estado.data)
  }
  const lluviaModeloVisible = lluvia && esModelo && lluviaModeloDatos.estado.status !== 'error' ? ultimoLluviaModelo : null
  const lluviaModeloPunto = consulta && lluviaModeloVisible
    ? puntoMasCercano(lluviaModeloVisible.puntos, consulta.lat, consulta.lon)
    : null
  const horaModelo = lluviaModeloVisible?.puntos[0]?.hora ?? null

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
    consulta?.lluvia && consulta.lluvia.fuente !== 'pronostico'
      ? `valor:${consulta.lluvia.fuente}:${consulta.lat},${consulta.lon},${consulta.lluvia.tiempo}`
      : null,
    (s) => {
      const { lat, lon, lluvia: l } = consulta!
      return l!.fuente === 'radar' ? getValorRadar(lat, lon, l!.tiempo, s) : getValorSatelite(lat, lon, l!.tiempo, s)
    },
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

  const elegirCiclon = (c: Ciclon, lon: number) =>
    setConsulta({ lat: c.actual.lat, lon, lluvia: null, fueraRadar: false, ciclon: c })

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
    const modeloAplica = lluvia && esModelo && lluviaModeloVisible !== null
    const imagenAplica = lluvia && !esModelo && tiempoActual !== null && (esSatelite || radarCubrePunto(lat, lon))
    const lluviaAplica = modeloAplica || imagenAplica
    // Con el radar no se informa "sin lluvia" fuera de su cobertura: se avisa que ahí no hay dato.
    const fueraRadar = lluvia && esRadar && tiempoActual !== null && !radarCubrePunto(lat, lon)
    if (!lluviaAplica && !fueraRadar && !viento && !onVerPronostico) {
      setConsulta(null)
      return
    }
    const tiempoPunto = esModelo ? (horaModelo ?? '') : (tiempoActual ?? '')
    setConsulta({
      lat,
      lon,
      lluvia: lluviaAplica ? { fuente, tiempo: tiempoPunto } : null,
      fueraRadar,
      ciclon: null,
    })

    // En celular la hoja inferior tapa la mitad de abajo: se sube el punto al tercio superior.
    if (compacto && mapa) {
      const p = mapa.latLngToContainerPoint(latlng)
      const destino = mapa.getSize().y * 0.28
      if (p.y > destino) mapa.panBy([0, p.y - destino], { animate: !reducido })
    }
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

  const verLinea = lluvia && !esModelo && tiempoActual !== null
  const tamano = mapa?.getSize()
  const altoTarjeta = tamano ? Math.max(160, tamano.y - 150) : undefined
  const anchoTarjeta = tamano ? Math.min(260, tamano.x - 40) : 260

  const cuerpoPunto = consulta && (
    <div className="punto__cuerpo">
      <p className="punto__lugar">
        <MapPin size={14} aria-hidden="true" /> {coordenadas(consulta.lat, consulta.lon)}
      </p>
      {consulta.lluvia && consulta.lluvia.fuente === 'pronostico' && (
        <SeccionLluviaModelo punto={lluviaModeloPunto} ahora={ahora} />
      )}
      {consulta.lluvia && consulta.lluvia.fuente !== 'pronostico' && (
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
              id: `mapa:${consulta.lat.toFixed(3)},${lonNormal(consulta.lon).toFixed(3)}`,
              nombre: coordenadas(consulta.lat, consulta.lon),
              lat: consulta.lat,
              lon: Number(lonNormal(consulta.lon).toFixed(4)),
            })}
          >
            <Umbrella size={16} aria-hidden="true" /> Ver pronóstico de este lugar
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
          <EventosMapa onArea={actualizarArea} onDrag={limpiarZona} onClick={alClic} />

          {lluvia && esRadar && listaTiempos.map((t, i) => {
            if (!animando && i !== indice) return null
            const params = { layers: RADAR_CAPA, format: 'image/png', transparent: true, version: '1.3.0', time: t }
            return (
              <WMSTileLayer
                key={`r:${t}`}
                url={RADAR_WMS}
                params={params as L.WMSParams}
                opacity={i === indice ? opacidad : 0}
                attribution={RADAR_ATRIBUCION}
                zIndex={10}
                className="mapa__radar"
              />
            )
          })}

          {lluvia && esModelo && <Atribucion texto={LLUVIA_MODELO_ATRIBUCION} />}
          {lluvia && esModelo && lluviaModeloVisible && (
            <CapaLluviaModelo datos={lluviaModeloVisible} opacidad={opacidad} />
          )}

          {lluvia && esSatelite && listaTiempos.map((t, i) => {
            if (!animando && i !== indice) return null
            return <CapaSatelite key={`s:${t}`} tiempo={t} opacidad={i === indice ? opacidad : 0} />
          })}

          {viento && <Atribucion texto={VIENTO_ATRIBUCION} />}
          {vientoVisible && <CapaParticulas datos={vientoVisible} estatico={reducido} />}

          {ciclonesOn && <Atribucion texto={CICLONES_ATRIBUCION} />}
          {ciclonesOn && <CapaCiclones ciclones={listaCiclones} onElegir={elegirCiclon} />}

          {consulta && compacto && (
            <CircleMarker
              center={[consulta.lat, consulta.lon]}
              radius={8}
              pathOptions={{ color: '#fff', weight: 3, fillColor: '#0b6e85', fillOpacity: 1 }}
              interactive={false}
            />
          )}

          {consulta && !compacto && (
            <Popup
              position={[consulta.lat, consulta.lon]}
              className="punto"
              minWidth={anchoTarjeta}
              maxWidth={Math.max(anchoTarjeta, 300)}
              maxHeight={altoTarjeta}
              autoPanPaddingTopLeft={PADDING_TARJETA_ARRIBA}
              autoPanPaddingBottomRight={PADDING_TARJETA_ABAJO}
              eventHandlers={{ remove: () => setConsulta(null) }}
            >
              {cuerpoPunto}
            </Popup>
          )}
        </MapContainer>

        {/* Arriba a la izquierda: capas y avisos */}
        <div className="mapa__arriba">
          <div className="mapa-panel mapa-capas" role="toolbar" aria-label="Capas del mapa">
            <div className="mapa-seg" role="group" aria-label="Capas visibles">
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
                tip={esRadar
                  ? 'Radar NOAA (EE. UU.)'
                  : esModelo
                    ? 'Pronóstico de lluvia: Open-Meteo (modelo)'
                    : 'Lluvia: satélite NASA (mundial)'}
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
            {lluvia && (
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
            )}
            {lluvia && !esRadar && (
              <div className="mapa-fuente-switch" role="group" aria-label="Fuente fuera de EE. UU.">
                <button
                  type="button"
                  className="mapa-fuente-switch__btn"
                  aria-pressed={esModelo}
                  onClick={() => setFuenteFueraRadar('pronostico')}
                >
                  <Umbrella size={13} aria-hidden="true" /> Pronóstico
                </button>
                <button
                  type="button"
                  className="mapa-fuente-switch__btn"
                  aria-pressed={esSatelite}
                  onClick={() => setFuenteFueraRadar('satelite')}
                >
                  <Satellite size={13} aria-hidden="true" /> Satélite
                </button>
              </div>
            )}
          </div>

          <div className="mapa-panel mapa-zonas" role="group" aria-label="Zonas del mapa">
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

          <div className="mapa__avisos" aria-live="polite">
            {masFuerte && !ciclonesOn && (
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
            {lluvia && !esModelo && tiempos.estado.status === 'loading' && (
              <p className="mapa-aviso"><LoaderCircle size={16} className="mapa__girar" aria-hidden="true" /> Cargando lluvia…</p>
            )}
            {lluvia && !esModelo && tiempos.estado.status === 'error' && (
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
            {lluvia && esModelo && lluviaModeloDatos.estado.status === 'loading' && (
              <p className="mapa-aviso"><LoaderCircle size={16} className="mapa__girar" aria-hidden="true" /> Cargando pronóstico de lluvia…</p>
            )}
            {lluvia && esModelo && lluviaModeloDatos.estado.status === 'error' && (
              <div className="mapa-aviso mapa-aviso--error" role="alert">
                <CircleAlert size={16} aria-hidden="true" />
                <span title={lluviaModeloDatos.estado.message}>
                  No se pudo cargar el pronóstico de lluvia de {LLUVIA_MODELO_FUENTE}.
                </span>
                <button type="button" className="mapa-aviso__btn" onClick={lluviaModeloDatos.reintentar}>
                  <RefreshCw size={14} aria-hidden="true" /> Reintentar
                </button>
              </div>
            )}
            {lluvia && esModelo && lluviaModeloDatos.estado.status === 'ready' && lluviaModeloDatos.estado.data.puntos.length === 0 && (
              <p className="mapa-aviso" role="status">Sin datos de lluvia para esta zona.</p>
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
                  titulo="Radar · lluvia"
                  colores={LEYENDA_RADAR.map((n) => n.color)}
                  etiquetas={LEYENDA_RADAR.map((n) => n.etiqueta)}
                  extremos={['Llovizna', 'Moderada', 'Tormenta']}
                />
              )}
              {lluvia && esModelo && (
                <Leyenda
                  titulo="Pronóstico de lluvia · mm/h"
                  colores={LEYENDA_LLUVIA_MODELO.map((n) => n.color)}
                  etiquetas={LEYENDA_LLUVIA_MODELO.map((n) => n.etiqueta)}
                  extremos={['Ligera', 'Moderada', 'Fuerte']}
                />
              )}
              {lluvia && esSatelite && (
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

          {lluvia && esModelo && horaModelo && (
            <div className="mapa-panel mapa-modelo-estado" aria-live="polite">
              <Umbrella size={18} className="mapa-modelo-estado__ic" aria-hidden="true" />
              <div className="mapa-modelo-estado__txt">
                <div className="mapa-linea__info">
                  <strong>{horaDe(horaModelo)}</strong>
                  <span>{hace(horaModelo, ahora)}</span>
                  <span className="mapa-linea__badge mapa-linea__badge--info">Modelo</span>
                </div>
                <div className="mapa-linea__pie">
                  <span className="mapa-linea__fuente">
                    Pronóstico de lluvia · {LLUVIA_MODELO_FUENTE}
                    <BotonTip
                      tip="Pronóstico numérico de Open-Meteo (no es radar). Solo EE. UU. tiene radar en vivo; el radar de Colombia y Canadá queda pendiente de fuente pública abierta."
                      lado="top"
                      limite={LIMITE_TIP}
                      className="mapa-linea__info-btn"
                      aria-label="Sobre el pronóstico de lluvia"
                    >
                      <Info size={13} aria-hidden="true" />
                    </BotonTip>
                  </span>
                </div>
              </div>
            </div>
          )}

          {verLinea && (
            <div className="mapa-panel mapa-linea">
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
                <div className="mapa-linea__info" aria-live="polite">
                  <strong>{horaDe(tiempoActual)}</strong>
                  <span>{hace(tiempoActual, ahora)}</span>
                  {lluviaVieja && <span className="mapa-linea__badge">Desactualizada</span>}
                  {!lluviaVieja && esRadar && indice === listaTiempos.length - 1 && (
                    <span className="mapa-linea__badge mapa-linea__badge--ok">En vivo</span>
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
          <div className="mapa-hoja" role="dialog" aria-label="Detalle del punto">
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
