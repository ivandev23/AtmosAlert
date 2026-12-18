import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { CalendarCheck, CircleAlert, Cpu, LocateFixed, MapPin, Radio, Star } from 'lucide-react'
import type { Pronostico, Ubicacion } from '../../types'
import type { Estado } from '../../hooks/useFetch'
import { categoriaCielo, esDeNochePorPronostico, esHoraNocturna, etiquetaClima, horaEnZona } from '../../lib/weather'
import { horaLocal } from '../../lib/format'
import { aUnidad, simboloUnidad } from '../../lib/temperatura'
import { useGeolocalizacion } from '../../hooks/useGeolocalizacion'
import { useUnidad } from '../../hooks/useUnidad'
import { AnimatedNumber } from '../ui/AnimatedNumber'
import { Skeleton } from '../ui/Skeleton'
import { ErrorCard } from '../ui/ErrorCard'
import { Sky } from './Sky'
import { BuscadorLugares } from './BuscadorLugares'

export interface FavoritoHero {
  esFavorito: boolean
  guardando: boolean
  mensaje?: string | null
  error?: boolean
  onAlternar: () => void
}

interface Props {
  ubicacion: Ubicacion
  pronostico: Estado<Pronostico>
  onSelect: (u: Ubicacion) => void
  onRetry: () => void
  conFondo?: boolean
  favorito?: FavoritoHero
  onVerMejorDia?: () => void
}

export function Hero({
  ubicacion,
  pronostico,
  onSelect,
  onRetry,
  conFondo = true,
  favorito,
  onVerMejorDia,
}: Props) {
  const reducido = useReducedMotion()
  const unidad = useUnidad()
  const geo = useGeolocalizacion(onSelect)

  const categoria = pronostico.status === 'ready' ? categoriaCielo(pronostico.data.actual.codigoClima) : 'parcial'
  const esNoche = pronostico.status === 'ready'
    ? esDeNochePorPronostico(pronostico.data)
    : esHoraNocturna(horaEnZona(ubicacion.zonaHoraria))
  const detalleLugar = [ubicacion.region, ubicacion.pais].filter(Boolean).join(', ')

  const entrada = (i: number) =>
    reducido
      ? {}
      : {
          initial: { opacity: 0, y: 20 },
          animate: { opacity: 1, y: 0 },
          transition: { duration: 0.5, delay: 0.1 + i * 0.1, ease: 'easeOut' as const },
        }

  return (
    <section className={`hero${conFondo ? '' : ' hero--sin-fondo'}${conFondo && esNoche ? ' hero--noche' : ''}`} id="inicio" aria-labelledby="hero-ciudad">
      {conFondo && (
        <AnimatePresence mode="popLayout">
          <motion.div
            key={`${categoria}-${esNoche ? 'noche' : 'dia'}`}
            className="hero__sky"
            initial={reducido ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={reducido ? undefined : { opacity: 0 }}
            transition={{ duration: 0.6 }}
          >
            <Sky categoria={categoria} noche={esNoche} />
          </motion.div>
        </AnimatePresence>
      )}

      <div className="hero__inner">
        <motion.div className="hero__panel" {...entrada(0)}>
          <div className="hero__head">
            <p className="hero__place">
              <MapPin size={18} aria-hidden="true" />
              <span id="hero-ciudad">{ubicacion.nombre}</span>
              {detalleLugar && <small className="hero__place-sub">{detalleLugar}</small>}
            </p>
            {favorito && (
              <button
                type="button"
                className={`hero__fav-btn${favorito.esFavorito ? ' hero__fav-btn--activo' : ''}`}
                aria-label={
                  favorito.esFavorito
                    ? `Quitar ${ubicacion.nombre} de favoritos`
                    : `Guardar ${ubicacion.nombre} en favoritos`
                }
                aria-pressed={favorito.esFavorito}
                title={favorito.esFavorito ? 'Guardado en favoritos (clic para quitar)' : 'Guardar en favoritos'}
                disabled={favorito.guardando}
                onClick={favorito.onAlternar}
              >
                <Star size={22} fill={favorito.esFavorito ? 'currentColor' : 'none'} aria-hidden="true" />
              </button>
            )}
          </div>
          {favorito?.mensaje && (
            <p
              className={`hero__fav-msg${favorito.error ? ' hero__fav-msg--error' : ''}`}
              role={favorito.error ? 'alert' : 'status'}
            >
              {favorito.mensaje}
            </p>
          )}

          <AnimatePresence mode="wait">
            <motion.div
              key={`${ubicacion.id}:${pronostico.status}`}
              initial={reducido ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reducido ? undefined : { opacity: 0, y: -8 }}
              transition={{ duration: 0.25 }}
            >
              {pronostico.status === 'loading' && (
                <div className="hero__loading">
                  <Skeleton className="skeleton--temp" label="Cargando clima actual" />
                  <Skeleton className="skeleton--line" />
                </div>
              )}

              {pronostico.status === 'error' && (
                <ErrorCard titulo="No se pudo cargar el clima" mensaje={pronostico.message} onRetry={onRetry} />
              )}

              {pronostico.status === 'ready' && (() => {
                const temp = aUnidad(pronostico.data.actual.temperatura, unidad)
                const sensacion = aUnidad(pronostico.data.actual.sensacionTermica, unidad)
                const sufijo = simboloUnidad(unidad)
                return (
                <>
                  <p className="hero__temp" aria-label={`${Math.round(temp)} grados ${unidad === 'F' ? 'Fahrenheit' : 'Celsius'}`}>
                    <AnimatedNumber value={temp} />
                    <span className="hero__deg" aria-hidden="true">{sufijo}</span>
                  </p>
                  <p className="hero__cond">{etiquetaClima(pronostico.data.actual.codigoClima)}</p>
                  <p className="hero__feels">
                    Sensación térmica <strong>{Math.round(sensacion)}{sufijo}</strong> ·{' '}
                    {pronostico.data.fuenteActual?.estado === 'real'
                      ? `Reporte ${horaLocal(pronostico.data.actual.actualizado)}`
                      : `Bloque modelo ${horaLocal(pronostico.data.actual.actualizado)}`}
                  </p>
                  <p
                    className={`hero__fuente hero__fuente--${pronostico.data.fuenteActual?.estado ?? 'modelo'}`}
                    title={pronostico.data.fuenteActual?.estacionNombre ?? undefined}
                  >
                    {pronostico.data.fuenteActual?.estado === 'real' ? (
                      <>
                        <Radio size={14} aria-hidden="true" />
                        <span>
                          Estación real {pronostico.data.fuenteActual.estacionId}
                          {pronostico.data.fuenteActual.distanciaKm != null && ` (${pronostico.data.fuenteActual.distanciaKm} km)`}
                        </span>
                      </>
                    ) : pronostico.data.fuenteActual?.estado === 'no_disponible' ? (
                      <>
                        <CircleAlert size={14} aria-hidden="true" />
                        <span>Estación METAR no disponible · Estimación Open-Meteo</span>
                      </>
                    ) : (
                      <>
                        <Cpu size={14} aria-hidden="true" />
                        <span>Estimación de modelo · Open-Meteo (sin estación cercana)</span>
                      </>
                    )}
                  </p>
                </>
                )
              })()}
            </motion.div>
          </AnimatePresence>
        </motion.div>

        <motion.div className="hero__search" {...entrada(1)}>
          <BuscadorLugares ubicacion={ubicacion} onSelect={onSelect} />

          <div className="hero__actions">
            <button type="button" className="btn btn--soft" onClick={geo.pedir} disabled={geo.buscando}>
              <LocateFixed size={18} aria-hidden="true" /> {geo.buscando ? 'Buscando…' : 'Usar mi ubicación'}
            </button>
            {onVerMejorDia ? (
              <button type="button" className="btn btn--primary" onClick={onVerMejorDia}>
                <CalendarCheck size={18} aria-hidden="true" /> Ver mejor día
              </button>
            ) : (
              <a className="btn btn--primary" href="#mejor-dia">
                <CalendarCheck size={18} aria-hidden="true" /> Ver mejor día
              </a>
            )}
          </div>
          {geo.error && (
            <p className="hero__geo-error" role="alert">
              {geo.error}
            </p>
          )}
        </motion.div>
      </div>
    </section>
  )
}
