import 'leaflet/dist/leaflet.css'
import { useEffect, useMemo, useState } from 'react'
import L from 'leaflet'
import { MapContainer, Marker, Popup, TileLayer, WMSTileLayer, useMap, useMapEvents } from 'react-leaflet'
import { CircleAlert, Clock, CloudRain, Layers, LoaderCircle, Pause, Play, RefreshCw, Wind } from 'lucide-react'
import type { RespuestaViento, VientoPunto } from '../../types'
import { getViento, type AreaVisible } from '../../services/api'
import { useFetch } from '../../hooks/useFetch'
import { horaDe } from '../../lib/format'
import {
  LEYENDA_RADAR, RADAR_ATRIBUCION, RADAR_CAPA, RADAR_FUENTE, RADAR_VIGENCIA_MS, RADAR_WMS,
  getTiemposRadar, getValorRadar, intensidadRadar, radarCubre,
} from '../../lib/radar'
import { LEYENDA_VIENTO, VIENTO_ATRIBUCION, VIENTO_FUENTE, nivelViento, puntoCardinal } from '../../lib/viento'

/** Centro aproximado de EE. UU. continental. */
const CENTRO: L.LatLngTuple = [39.5, -98.35]
const ZOOM_INICIAL = 4
const LIMITES_MUNDO: L.LatLngBoundsExpression = [[-85, -180], [85, 180]]

/** Mosaicos públicos de OpenStreetMap: válidos para la demo, no para producción. */
const OSM_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png'
const OSM_ATRIBUCION = '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>'

const PASO_ANIMACION_MS = 700
const REFRESCO_RADAR_MS = 5 * 60 * 1000

/** Espacio aproximado (px) que se deja para cada flecha de viento. */
const PX_POR_FLECHA = 72

interface VistaMapa {
  area: AreaVisible
  maxPuntos: number
}

interface ConsultaRadar {
  lat: number
  lon: number
  tiempo: string
}

function leerVista(map: L.Map): VistaMapa {
  const b = map.getBounds()
  const r = (n: number) => Math.round(n * 100) / 100
  const area = {
    norte: r(Math.min(90, b.getNorth())),
    sur: r(Math.max(-90, b.getSouth())),
    este: r(Math.min(180, b.getEast())),
    oeste: r(Math.max(-180, b.getWest())),
  }
  const { x, y } = map.getSize()
  const maxPuntos = Math.max(16, Math.min(100, Math.floor((x * y) / (PX_POR_FLECHA * PX_POR_FLECHA))))
  return { area, maxPuntos }
}

function EventosMapa({ onVista, onClick }: {
  onVista: (v: VistaMapa) => void
  onClick: (latlng: L.LatLng) => void
}) {
  const map = useMapEvents({
    moveend: () => onVista(leerVista(map)),
    resize: () => onVista(leerVista(map)),
    click: (e) => onClick(e.latlng),
  })
  useEffect(() => onVista(leerVista(map)), [map, onVista])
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

const FLECHA_SVG =
  '<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d="M12 2 L19 20 L12 15.5 L5 20 Z" fill="currentColor" stroke="#fff" stroke-width="1.5" stroke-linejoin="round"/></svg>'

function iconoViento(p: VientoPunto): L.DivIcon {
  const { color } = nivelViento(p.velocidadKmh)
  // La dirección indica de dónde viene el viento; la flecha apunta hacia donde va.
  const giro = (p.direccionGrados + 180) % 360
  const escala = 0.8 + Math.min(p.velocidadKmh, 80) / 160
  return L.divIcon({
    className: 'viento-flecha',
    html: `<span style="color:${color};transform:rotate(${giro}deg) scale(${escala.toFixed(2)})">${FLECHA_SVG}</span>`,
    iconSize: [44, 44],
    iconAnchor: [22, 22],
    popupAnchor: [0, -14],
  })
}

const kmh = (n: number) => `${Math.round(n)} km/h`

function haceMinutos(iso: string, ahora: number): string {
  const min = Math.max(0, Math.round((ahora - Date.parse(iso)) / 60000))
  return min === 0 ? 'ahora' : `hace ${min} min`
}

export default function MapaClima() {
  const [mapa, setMapa] = useState<L.Map | null>(null)
  const [radar, setRadar] = useState(true)
  const [viento, setViento] = useState(false)
  const [opacidad, setOpacidad] = useState(0.7)
  const [animando, setAnimando] = useState(false)
  const [cuadro, setCuadro] = useState<number | null>(null)
  const [vista, setVista] = useState<VistaMapa | null>(null)
  const [consulta, setConsulta] = useState<ConsultaRadar | null>(null)
  const [ahora, setAhora] = useState(() => Date.now())
  const [refrescoRadar, setRefrescoRadar] = useState(0)

  useEffect(() => {
    const reloj = setInterval(() => setAhora(Date.now()), 30_000)
    const radarTimer = setInterval(() => setRefrescoRadar((n) => n + 1), REFRESCO_RADAR_MS)
    return () => {
      clearInterval(reloj)
      clearInterval(radarTimer)
    }
  }, [])

  // ---- Radar ----
  const enCobertura = vista ? radarCubre(vista.area) : true
  const tiempos = useFetch(radar ? `radar:${refrescoRadar}` : null, getTiemposRadar)
  const listaTiempos = tiempos.estado.status === 'ready' ? tiempos.estado.data : []
  const indice = listaTiempos.length === 0 ? -1 : Math.min(cuadro ?? listaTiempos.length - 1, listaTiempos.length - 1)
  const tiempoActual = indice >= 0 ? listaTiempos[indice] : null
  const ultimoTiempo = listaTiempos.at(-1) ?? null
  const radarViejo = ultimoTiempo !== null && ahora - Date.parse(ultimoTiempo) > RADAR_VIGENCIA_MS

  useEffect(() => {
    if (!animando || listaTiempos.length < 2) return
    const n = listaTiempos.length
    const id = setInterval(() => setCuadro((c) => ((c ?? n - 1) + 1) % n), PASO_ANIMACION_MS)
    return () => clearInterval(id)
  }, [animando, listaTiempos.length])

  const valorRadar = useFetch(
    consulta ? `valor:${consulta.lat},${consulta.lon},${consulta.tiempo}` : null,
    (s) => getValorRadar(consulta!.lat, consulta!.lon, consulta!.tiempo, s),
  )

  // ---- Viento ----
  const claveViento = viento && vista
    ? `viento:${vista.area.norte},${vista.area.sur},${vista.area.este},${vista.area.oeste}:${vista.maxPuntos}`
    : null
  const vientoDatos = useFetch(claveViento, (s) => getViento(vista!.area, vista!.maxPuntos, s))

  // Mientras se carga el área nueva se siguen mostrando las flechas anteriores.
  const [ultimoViento, setUltimoViento] = useState<RespuestaViento | null>(null)
  if (vientoDatos.estado.status === 'ready' && vientoDatos.estado.data !== ultimoViento) {
    setUltimoViento(vientoDatos.estado.data)
  }
  const mostrarViento = viento && vientoDatos.estado.status !== 'error'
  const puntosViento = useMemo(
    () => (mostrarViento && ultimoViento ? ultimoViento.puntos : []),
    [mostrarViento, ultimoViento],
  )
  const iconos = useMemo(() => puntosViento.map(iconoViento), [puntosViento])

  const alClic = (latlng: L.LatLng) => {
    if (!radar || !tiempoActual || !radarCubre({ norte: latlng.lat, sur: latlng.lat, este: latlng.lng, oeste: latlng.lng })) {
      setConsulta(null)
      return
    }
    setConsulta({ lat: Number(latlng.lat.toFixed(4)), lon: Number(latlng.lng.toFixed(4)), tiempo: tiempoActual })
  }

  const sinCapas = !radar && !viento
  const alternarAnimacion = () => {
    if (animando) setAnimando(false)
    else {
      setConsulta(null)
      setAnimando(true)
    }
  }

  return (
    <div className="mapa">
      <div className="mapa__toolbar" role="toolbar" aria-label="Capas del mapa">
        <div className="mapa__capas" role="group" aria-label="Capas">
          <button
            type="button"
            className="mapa__capa"
            aria-pressed={sinCapas}
            onClick={() => {
              setRadar(false)
              setViento(false)
              setAnimando(false)
              setConsulta(null)
            }}
          >
            <Layers size={18} aria-hidden="true" /> Sin capas
          </button>
          <button type="button" className="mapa__capa" aria-pressed={radar} onClick={() => {
            setRadar((v) => !v)
            setAnimando(false)
            setConsulta(null)
          }}>
            <CloudRain size={18} aria-hidden="true" /> Radar
          </button>
          <button type="button" className="mapa__capa" aria-pressed={viento} onClick={() => setViento((v) => !v)}>
            <Wind size={18} aria-hidden="true" /> Viento
          </button>
        </div>

        {radar && (
          <div className="mapa__radar-ctrl">
            <button
              type="button"
              className="mapa__capa mapa__capa--icono"
              onClick={alternarAnimacion}
              disabled={listaTiempos.length < 2}
              aria-label={animando ? 'Pausar animación del radar' : 'Reproducir últimas imágenes del radar'}
              title={animando ? 'Pausar' : 'Animar'}
            >
              {animando ? <Pause size={18} aria-hidden="true" /> : <Play size={18} aria-hidden="true" />}
            </button>
            <label className="mapa__opacidad">
              <span>Opacidad</span>
              <input
                type="range"
                min={0.2}
                max={1}
                step={0.1}
                value={opacidad}
                onChange={(e) => setOpacidad(Number(e.target.value))}
                aria-valuetext={`${Math.round(opacidad * 100)} %`}
              />
            </label>
            {tiempoActual && (
              <span className={`mapa__hora${radarViejo ? ' mapa__hora--vieja' : ''}`} aria-live="polite">
                <Clock size={16} aria-hidden="true" />
                Radar {horaDe(tiempoActual)} · {haceMinutos(tiempoActual, ahora)}
                {animando && ` (${indice + 1}/${listaTiempos.length})`}
              </span>
            )}
          </div>
        )}
      </div>

      <div className="mapa__canvas">
        <MapContainer
          ref={setMapa}
          center={CENTRO}
          zoom={ZOOM_INICIAL}
          minZoom={3}
          maxZoom={11}
          maxBounds={LIMITES_MUNDO}
          maxBoundsViscosity={1}
          worldCopyJump={false}
          className="mapa__leaflet"
        >
          <TileLayer url={OSM_URL} attribution={OSM_ATRIBUCION} maxZoom={19} />
          <EventosMapa onVista={setVista} onClick={alClic} />

          {radar && enCobertura && listaTiempos.map((t, i) => {
            if (!animando && i !== indice) return null
            const params = { layers: RADAR_CAPA, format: 'image/png', transparent: true, version: '1.3.0', time: t }
            return (
              <WMSTileLayer
                key={t}
                url={RADAR_WMS}
                params={params as L.WMSParams}
                opacity={i === indice ? opacidad : 0}
                attribution={RADAR_ATRIBUCION}
                zIndex={10}
              />
            )
          })}

          {viento && <Atribucion texto={VIENTO_ATRIBUCION} />}
          {puntosViento.map((p, i) => (
            <Marker
              key={`${p.lat},${p.lon}`}
              position={[p.lat, p.lon]}
              icon={iconos[i]}
              title={`Viento ${kmh(p.velocidadKmh)} del ${puntoCardinal(p.direccionGrados)}`}
              alt={`Viento ${kmh(p.velocidadKmh)} del ${puntoCardinal(p.direccionGrados)}`}
            >
              <Popup>
                <div className="mapa__popup">
                  <p className="mapa__popup-valor">{kmh(p.velocidadKmh)}</p>
                  <p>Desde el {puntoCardinal(p.direccionGrados)} ({Math.round(p.direccionGrados)}°)</p>
                  {p.rafagaKmh !== null && <p>Ráfagas: {kmh(p.rafagaKmh)}</p>}
                  <p>Hora del dato: {horaDe(p.hora)}</p>
                  <p className="mapa__popup-fuente">Fuente: {VIENTO_FUENTE} · {p.lat.toFixed(2)}, {p.lon.toFixed(2)}</p>
                </div>
              </Popup>
            </Marker>
          ))}

          {consulta && (
            <Popup position={[consulta.lat, consulta.lon]} eventHandlers={{ remove: () => setConsulta(null) }}>
              <div className="mapa__popup">
                {valorRadar.estado.status === 'loading' && <p>Consultando radar…</p>}
                {valorRadar.estado.status === 'error' && <p>No se pudo leer el radar en este punto.</p>}
                {valorRadar.estado.status === 'ready' && (
                  <>
                    <p className="mapa__popup-valor">{intensidadRadar(valorRadar.estado.data)}</p>
                    <p>{valorRadar.estado.data === null ? 'Sin eco de radar' : `${Math.round(valorRadar.estado.data)} dBZ`}</p>
                  </>
                )}
                <p>Imagen: {horaDe(consulta.tiempo)}</p>
                <p className="mapa__popup-fuente">Fuente: {RADAR_FUENTE}</p>
              </div>
            </Popup>
          )}
        </MapContainer>

        <div className="mapa__avisos" aria-live="polite">
          {radar && tiempos.estado.status === 'loading' && (
            <p className="mapa__aviso"><LoaderCircle size={16} className="mapa__girar" aria-hidden="true" /> Cargando radar…</p>
          )}
          {radar && tiempos.estado.status === 'error' && (
            <div className="mapa__aviso mapa__aviso--error" role="alert">
              <CircleAlert size={16} aria-hidden="true" />
              <span>Radar no disponible: {tiempos.estado.message}</span>
              <button type="button" className="mapa__reintentar" onClick={tiempos.reintentar}>
                <RefreshCw size={16} aria-hidden="true" /> Reintentar
              </button>
            </div>
          )}
          {radar && radarViejo && ultimoTiempo && (
            <p className="mapa__aviso mapa__aviso--alerta" role="status">
              <Clock size={16} aria-hidden="true" />
              La imagen más reciente del radar es de {horaDe(ultimoTiempo)} (más de 15 min).
            </p>
          )}
          {viento && vientoDatos.estado.status === 'loading' && (
            <p className="mapa__aviso"><LoaderCircle size={16} className="mapa__girar" aria-hidden="true" /> Cargando viento…</p>
          )}
          {viento && vientoDatos.estado.status === 'error' && (
            <div className="mapa__aviso mapa__aviso--error" role="alert">
              <CircleAlert size={16} aria-hidden="true" />
              <span title={vientoDatos.estado.message}>No se pudo cargar el viento de {VIENTO_FUENTE}. Intenta de nuevo en unos minutos.</span>
              <button type="button" className="mapa__reintentar" onClick={vientoDatos.reintentar}>
                <RefreshCw size={16} aria-hidden="true" /> Reintentar
              </button>
            </div>
          )}
          {viento && vientoDatos.estado.status === 'ready' && vientoDatos.estado.data.puntos.length === 0 && (
            <p className="mapa__aviso" role="status">Sin datos de viento para esta zona.</p>
          )}
        </div>

        {radar && !enCobertura && (
          <div className="mapa__cobertura" role="status">
            <CloudRain size={28} aria-hidden="true" />
            <p className="mapa__title">Sin cobertura de radar aquí</p>
            <p className="muted">El radar de NOAA solo cubre EE. UU. continental.</p>
            <button
              type="button"
              className="btn btn--soft"
              onClick={() => mapa?.flyTo(CENTRO, ZOOM_INICIAL)}
            >
              Ir a EE. UU.
            </button>
          </div>
        )}

        {((radar && enCobertura) || viento) && (
          <div className="mapa__leyendas">
            {radar && enCobertura && (
              <div className="mapa__leyenda" aria-label="Leyenda del radar">
                <p className="mapa__leyenda-titulo">Precipitación</p>
                <ul>
                  {LEYENDA_RADAR.map((n) => (
                    <li key={n.desde}><span style={{ background: n.color }} aria-hidden="true" />{n.etiqueta}</li>
                  ))}
                </ul>
                <p className="mapa__leyenda-rango" aria-hidden="true"><span>Llovizna</span><span>Tormenta</span></p>
              </div>
            )}
            {viento && (
              <div className="mapa__leyenda" aria-label="Leyenda del viento">
                <p className="mapa__leyenda-titulo">Viento (km/h)</p>
                <ul>
                  {LEYENDA_VIENTO.map((n) => (
                    <li key={n.desde}><span style={{ background: n.color }} aria-hidden="true" />{n.etiqueta}</li>
                  ))}
                </ul>
                <p className="mapa__leyenda-rango" aria-hidden="true"><span>0</span><span>60+</span></p>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
