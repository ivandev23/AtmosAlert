import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import {
  CalendarCheck, ChartColumn, Cloud, Droplets, LogOut, Map, Star, UserRound,
} from 'lucide-react'
import type { ActividadId, Ciclon, Favorito, Pronostico, Ubicacion } from '../types'
import type { Estado } from '../hooks/useFetch'
import { useAlertas, useLluvia, useMejorDia, usePronostico } from '../hooks/useDatos'
import { listarFavoritos } from '../services/favoritosService'
import { CIUDADES } from '../lib/cities'
import { categoriaCielo, esDeNoche } from '../lib/weather'
import { desplazarAlInicio, navegar } from '../lib/router'
import { useAuth } from '../hooks/useAuth'
import { useUnidad } from '../hooks/useUnidad'
import { VistaFavoritos } from '../components/favoritos/VistaFavoritos'
import { VistaPerfil } from '../components/perfil/VistaPerfil'
import { CiclonDetalle } from '../components/forecast/CiclonDetalle'
import { RainForecast } from '../components/forecast/RainForecast'
import { TemperatureChart } from '../components/forecast/TemperatureChart'
import { BestDay } from '../components/bestDay/BestDay'
import { SelectorLugar } from '../components/bestDay/SelectorLugar'
import { Hero } from '../components/hero/Hero'
import { Sky } from '../components/hero/Sky'
import { AlertBanner } from '../components/alerts/AlertBanner'
import { Metrics } from '../components/metrics/Metrics'
import { Skeleton } from '../components/ui/Skeleton'
import { Navbar } from '../components/layout/Navbar'

// Leaflet pesa ~150 kB: se carga solo al abrir la vista del mapa.
const MapaClima = lazy(() => import('../components/map/MapaClima'))

type Vista = 'mapa' | 'pronostico' | 'mejor-dia' | 'favoritos' | 'estadisticas' | 'perfil'

const secciones = [
  { id: 'mapa', label: 'Mapa', icon: Map },
  { id: 'pronostico', label: 'Pronóstico', icon: Droplets },
  { id: 'mejor-dia', label: 'Mejor día', icon: CalendarCheck },
  { id: 'favoritos', label: 'Favoritos', icon: Star },
  { id: 'estadisticas', label: 'Estadísticas', icon: ChartColumn },
] as const

type PronosticoHook = ReturnType<typeof usePronostico>
type LluviaHook = ReturnType<typeof useLluvia>
type AlertasHook = ReturnType<typeof useAlertas>

export default function AppShell() {
  const reducido = useReducedMotion()
  const { cerrarSesion } = useAuth()
  const [vista, setVista] = useState<Vista>('mapa')
  const [ubicacion, setUbicacion] = useState<Ubicacion>(CIUDADES[0])
  const [favoritoMejorDiaId, setFavoritoMejorDiaId] = useState<string | null>(null)
  const [ciclonActivo, setCiclonActivo] = useState<Ciclon | null>(null)
  const [irHeroSeq, setIrHeroSeq] = useState(0)
  const [ahora, setAhora] = useState(() => new Date())
  const viewRef = useRef<HTMLElement>(null)
  const pronostico = usePronostico(ubicacion)
  const lluvia = useLluvia(ubicacion)
  const alertas = useAlertas(ubicacion)

  useEffect(() => {
    const id = window.setInterval(() => setAhora(new Date()), 60_000)
    return () => window.clearInterval(id)
  }, [])

  useEffect(() => {
    // Al cambiar de una vista con scroll propio (.app__view--scroll) a otra con overflow: hidden,
    // el navegador conserva el scrollTop anterior si no se restablece.
    if (viewRef.current) viewRef.current.scrollTop = 0
  }, [vista])

  const seleccionarDesdeHeader = (u: Ubicacion) => {
    setCiclonActivo(null)
    setUbicacion(u)
    setVista('pronostico')
    setIrHeroSeq((n) => n + 1)
  }
  const categoria = (ciclonActivo && vista === 'pronostico')
    ? 'tormenta'
    : vista === 'mejor-dia' && favoritoMejorDiaId !== null && categoriaMejorDia
      ? categoriaMejorDia
      : pronostico.estado.status === 'ready'
        ? categoriaCielo(pronostico.estado.data.actual.codigoClima)
        : 'parcial'
  const deNoche = esDeNoche(
    pronostico.estado.status === 'ready' ? pronostico.estado.data.zonaHoraria : ubicacion.zonaHoraria,
    pronostico.estado.status === 'ready' ? pronostico.estado.data.actual.actualizado : undefined,
    ahora,
  )
  const nochePronostico = vista === 'pronostico' && deNoche && !ciclonActivo

  return (
    <div className={`app${vista === 'mapa' ? ' app--mapa' : ''}`}>
      {vista === 'pronostico' && (
        <div className="app__sky" aria-hidden="true">
          <Sky categoria={categoria} deNoche={deNoche && !ciclonActivo} />
          {ciclonActivo && (
            <>
              <video
                className="app__sky-video"
                src="/video/videodefondo.mp4"
                autoPlay={!reducido}
                loop={!reducido}
                muted
                playsInline
                preload="auto"
              />
              <div className="app__sky-scrim" />
            </>
          )}
        </div>
      )}

      <aside className="app__sidebar">
        <a href="/app" className="app__brand" onClick={(e) => e.preventDefault()} aria-label="AtmosAlert">
          <span className="app__logo" aria-hidden="true"><Cloud size={20} /></span>
        </a>

        <nav className="app__nav" aria-label="Secciones">
          {secciones.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              className="app__navitem"
              aria-label={label}
              aria-current={vista === id ? 'page' : undefined}
              onClick={() => setVista(id)}
              title={label}
            >
              <Icon size={22} aria-hidden="true" />
            </button>
          ))}
        </nav>

        <div className="app__side-foot">
          <button
            type="button"
            className="app__navitem"
            aria-label="Perfil"
            aria-current={vista === 'perfil' ? 'page' : undefined}
            onClick={() => setVista('perfil')}
            title="Perfil"
          >
            <UserRound size={22} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="app__navitem app__navitem--salir"
            aria-label="Salir"
            title="Salir"
            onClick={() => {
              cerrarSesion()
              navegar('/')
            }}
          >
            <LogOut size={22} aria-hidden="true" />
          </button>
        </div>
      </aside>

      <main className="app__main">
        {vista !== 'pronostico' && (
          <Navbar
            ubicacion={ubicacion}
            onSelectUbicacion={seleccionarDesdeHeader}
            alertas={alertas.estado}
            vistaActual={vista}
            onCambiarVista={(id) => setVista(id as Vista)}
          />
        )}

        <section
          ref={viewRef}
          className={`app__view${vista === 'perfil' || vista === 'favoritos' ? ' app__view--scroll' : ''}`}
        >
          <AnimatePresence mode="wait">
            <motion.div
              key={vista}
              className="app__view-inner"
              initial={reducido ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reducido ? undefined : { opacity: 0, y: -8 }}
              transition={{ duration: 0.25, ease: 'easeOut' }}
            >
              {vista === 'mapa' && (
                <VistaMapa
                  onVerPronostico={(u, ciclon) => {
                    setUbicacion(u)
                    setCiclonActivo(ciclon ?? null)
                    setVista('pronostico')
                  }}
                />
              )}
              {vista === 'pronostico' && (
                <VistaPronostico
                  ubicacion={ubicacion}
                  ciclon={ciclonActivo}
                  noche={nochePronostico}
                  pronostico={pronostico}
                  lluvia={lluvia}
                  alertas={alertas}
                  irHeroSeq={irHeroSeq}
                  onSelect={(u) => {
                    setCiclonActivo(null)
                    setUbicacion(u)
                  }}
                  onVolverMapa={() => setVista('mapa')}
                  onSalirCiclon={() => setCiclonActivo(null)}
                />
              )}
              {vista === 'mejor-dia' && (
                <VistaMejorDia
                  ubicacion={ubicacion}
                  favoritoId={favoritoMejorDiaId}
                  onFavoritoId={setFavoritoMejorDiaId}
                />
              )}
              {vista === 'favoritos' && (
                <VistaFavoritos
                  onVerMejorDia={(f: Favorito) => {
                    setFavoritoMejorDiaId(f.id)
                    setVista('mejor-dia')
                  }}
                />
              )}
              {vista === 'estadisticas' && (
                <VistaEstadisticas estado={pronostico.estado} onRetry={pronostico.reintentar} />
              )}
              {vista === 'perfil' && <VistaPerfil />}
            </motion.div>
          </AnimatePresence>
        </section>
      </main>
    </div>
  )
}

function VistaMapa({ onVerPronostico }: { onVerPronostico: (u: Ubicacion, ciclon?: Ciclon) => void }) {
  return (
    <Suspense fallback={<Skeleton className="mapa__skeleton" label="Cargando mapa" />}>
      <MapaClima onVerPronostico={onVerPronostico} />
    </Suspense>
  )
}

function VistaPronostico({
  ubicacion,
  ciclon,
  noche,
  pronostico,
  lluvia,
  alertas,
  irHeroSeq,
  onSelect,
  onVolverMapa,
  onSalirCiclon,
}: {
  ubicacion: Ubicacion
  ciclon: Ciclon | null
  noche: boolean
  pronostico: PronosticoHook
  lluvia: LluviaHook
  alertas: AlertasHook
  irHeroSeq: number
  onSelect: (u: Ubicacion) => void
  onVolverMapa: () => void
  onSalirCiclon: () => void
}) {
  const scrollRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (irHeroSeq === 0) return
    desplazarAlInicio(scrollRef.current, '#inicio')
  }, [irHeroSeq])

  const [favoritos, setFavoritos] = useState<Favorito[]>([])
  const [guardandoFav, setGuardandoFav] = useState(false)
  const [avisoFav, setAvisoFav] = useState<{ texto: string; error: boolean } | null>(null)

  useEffect(() => {
    const ctrl = new AbortController()
    listarFavoritos(ctrl.signal)
      .then((res) => setFavoritos(res.favoritos))
      .catch(() => {
        /* sin sesión o sin favoritos aún */
      })
    return () => ctrl.abort()
  }, [ubicacion.id])

  const favoritoMatch = favoritos.find(
    (f) => Math.abs(f.latitud - ubicacion.lat) < 0.01 && Math.abs(f.longitud - ubicacion.lon) < 0.01,
  )

  const alternarFavorito = async () => {
    if (guardandoFav) return
    setGuardandoFav(true)
    setAvisoFav(null)
    try {
      if (favoritoMatch) {
        await borrarFavorito(favoritoMatch.id)
        setFavoritos((prev) => prev.filter((f) => f.id !== favoritoMatch.id))
        setAvisoFav({ texto: 'Quitado de favoritos.', error: false })
      } else {
        const actividades = await getActividades()
        const creado = await crearFavorito({
          nombre: ubicacion.nombre,
          latitud: ubicacion.lat,
          longitud: ubicacion.lon,
          actividades,
        })
        setFavoritos((prev) => [...prev, creado])
        setAvisoFav({ texto: 'Guardado en tus favoritos.', error: false })
      }
    } catch (e) {
      const msg = e instanceof ApiError ? e.message : 'No se pudo actualizar favoritos.'
      setAvisoFav({ texto: msg, error: true })
    } finally {
      setGuardandoFav(false)
    }
  }

  return (
    <div className={`pronostico-app${ciclon ? ' pronostico-app--ciclon' : ''}${noche ? ' pronostico-app--noche' : ''}`}>
      <div className="pronostico-app__scroll" ref={scrollRef}>
        {ciclon ? (
          <CiclonDetalle
            ciclon={ciclon}
            ubicacion={ubicacion}
            onVolverMapa={onVolverMapa}
            onVerClimaNormal={onSalirCiclon}
          />
        ) : (
          <Hero
            conFondo={false}
            ubicacion={ubicacion}
            pronostico={pronostico.estado}
            onSelect={onSelect}
            onRetry={pronostico.reintentar}
            favorito={{
              esFavorito: Boolean(favoritoMatch),
              guardando: guardandoFav,
              mensaje: avisoFav?.texto ?? null,
              error: avisoFav?.error,
              onAlternar: alternarFavorito,
            }}
          />
        )}
        <div className="pronostico-app__content">
          {!ciclon && <AlertBanner estado={alertas.estado} onRetry={alertas.reintentar} />}
          <Metrics pronostico={pronostico.estado} onRetry={pronostico.reintentar} />
          <RainForecast ubicacion={ubicacion} lluvia={lluvia.estado} pronostico={pronostico.estado} onRetry={lluvia.reintentar} />


        </div>
      </div>
    </div>
  )
}

function VistaMejorDia({
  ubicacion,
  favoritoId,
  onFavoritoId,
}: {
  ubicacion: Ubicacion
  favoritoId: string | null
  onFavoritoId: (id: string | null) => void
}) {
  const [actividad, setActividad] = useState<ActividadId>('correr')
  const [favoritos, setFavoritos] = useState<Favorito[]>([])
  const [avisoBorrado, setAvisoBorrado] = useState<string | null>(null)
  const unidad = useUnidad()

  useEffect(() => {
    const ctrl = new AbortController()
    listarFavoritos(ctrl.signal)
      .then((res) => setFavoritos(res.favoritos))
      .catch(() => {
        /* sin favoritos cargados, sigue disponible Lugar actual */
      })
    return () => ctrl.abort()
  }, [])

  const favoritoActual = favoritoId ? (favoritos.find((f) => f.id === favoritoId) ?? null) : null
  const actividadesPermitidas = favoritoActual?.actividades.map((a) => a.actividad)
  const actividadEfectiva =
    actividadesPermitidas && actividadesPermitidas.length > 0 && !actividadesPermitidas.includes(actividad)
      ? actividadesPermitidas[0]
      : actividad

  const ubicacionEvaluada: Ubicacion = favoritoActual
    ? { id: favoritoActual.id, nombre: favoritoActual.nombre, lat: favoritoActual.latitud, lon: favoritoActual.longitud }
    : ubicacion

  const { estado, reintentar } = useMejorDia(ubicacionEvaluada, actividadEfectiva, {
    unidad,
    favoritoId: favoritoId ?? undefined,
  })

  const es404Favorito = estado.status === 'error' && estado.httpStatus === 404 && favoritoId !== null
  useEffect(() => {
    if (!es404Favorito) return
    const ctrl = new AbortController()
    listarFavoritos(ctrl.signal)
      .then((res) => {
        setFavoritos(res.favoritos)
        onFavoritoId(null)
        setAvisoBorrado('Este lugar ya no existe. Volvimos al lugar actual.')
      })
      .catch(() => {
        onFavoritoId(null)
        setAvisoBorrado('Este lugar ya no existe. Volvimos al lugar actual.')
      })
    return () => ctrl.abort()
  }, [es404Favorito, onFavoritoId])

  const seleccionar = (f: Favorito | null) => {
    setAvisoBorrado(null)
    onFavoritoId(f ? f.id : null)
    if (f && f.actividades.length > 0 && !f.actividades.some((a) => a.actividad === actividad)) {
      setActividad(f.actividades[0].actividad)
    }
  }

  return (
    <div className="mejor-home">
      {avisoBorrado && (
        <p className="auth-status auth-status--error" role="alert">
          {avisoBorrado}
        </p>
      )}
      <BestDay
        ubicacion={ubicacionEvaluada}
        actividad={actividadEfectiva}
        actividades={actividadesPermitidas}
        onActividad={setActividad}
        selector={
          <SelectorLugar
            ubicacion={ubicacion}
            favoritos={favoritos}
            favoritoId={favoritoId}
            onSeleccionar={seleccionar}
          />
        }
        estado={estado}
        onRetry={reintentar}
      />
    </div>
  )
}

function VistaEstadisticas({ estado, onRetry }: { estado: Estado<Pronostico>; onRetry: () => void }) {
  return (
    <div className="estadisticas">
      <TemperatureChart pronostico={estado} onRetry={onRetry} />
    </div>
  )
}
