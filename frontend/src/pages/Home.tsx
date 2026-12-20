import { useEffect, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import type { ActividadId, Ubicacion } from '../types'
import { CIUDADES, leerUbicacionPendiente, limpiarUbicacionPendiente } from '../lib/cities'
import { useAlertas, useAlertasDestacadas, useLluvia, useMejorDia, usePronostico } from '../hooks/useDatos'
import { useUnidad } from '../hooks/useUnidad'
import { useTema } from '../hooks/useTema'
import { SelectorTema } from '../components/tema/SelectorTema'
import { Navbar } from '../components/layout/Navbar'
import { NoticiasHome } from '../components/noticias/NoticiasHome'
import { Footer } from '../components/layout/Footer'
import { Hero } from '../components/hero/Hero'
import { AlertBanner } from '../components/alerts/AlertBanner'
import { Metrics } from '../components/metrics/Metrics'
import { RainForecast } from '../components/forecast/RainForecast'
import { TemperatureChart } from '../components/forecast/TemperatureChart'
import { BestDay } from '../components/bestDay/BestDay'
import { irASeccion } from '../lib/router'

export default function Home() {
  const tema = useTema()
  const reducido = useReducedMotion()
  const video = tema.oscuro ? '/video/videodefondo.mp4' : '/video/videoforhome.mp4'
  const portada = tema.oscuro ? '/video/ciclon.webp' : '/video/videoforhome-poster.webp'
  const unidad = useUnidad()
  const [ubicacion, setUbicacion] = useState<Ubicacion>(() => leerUbicacionPendiente() ?? CIUDADES[0])
  const [actividad, setActividad] = useState<ActividadId>('correr')

  useEffect(() => {
    limpiarUbicacionPendiente()
  }, [])

  const pronostico = usePronostico(ubicacion)
  const lluvia = useLluvia(ubicacion)
  const alertas = useAlertas(ubicacion)
  const alertasGlobales = useAlertasDestacadas(12)
  const mejorDia = useMejorDia(ubicacion, actividad, { unidad })

  return (
    <div className="home">
      <div className="home__fondo" aria-hidden="true">
        {reducido ? (
          <img className="home__video" src={portada} alt="" />
        ) : (
          <video
            className="home__video"
            src={video}
            poster={portada}
            autoPlay
            loop
            muted
            playsInline
            preload="metadata"
          />
        )}
        <div className="home__scrim" />
      </div>
      <Navbar
        selectorTema={<SelectorTema {...tema} />}
        ubicacion={ubicacion}
        onSelectUbicacion={(u) => {
          setUbicacion(u)
          window.setTimeout(() => irASeccion('#inicio'), 0)
        }}
        alertas={alertas.estado}
        onReintentarAlertas={alertas.reintentar}
        alertasGlobales={alertasGlobales.estado}
        onReintentarAlertasGlobales={alertasGlobales.reintentar}
      />
      <main className="page">
        <Hero
          ubicacion={ubicacion}
          pronostico={pronostico.estado}
          onSelect={setUbicacion}
          onRetry={pronostico.reintentar}
          conFondo={false}
        />

        <div className="container">
          <AnimatePresence mode="wait">
            <motion.div
              key={ubicacion.id + ubicacion.lat}
              className="stack"
              initial={reducido ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reducido ? undefined : { opacity: 0 }}
              transition={{ duration: 0.3 }}
            >
              <div id="alertas">
                <AlertBanner estado={alertas.estado} onRetry={alertas.reintentar} />
              </div>
              <Metrics pronostico={pronostico.estado} onRetry={pronostico.reintentar} />
              <RainForecast ubicacion={ubicacion} lluvia={lluvia.estado} pronostico={pronostico.estado} onRetry={lluvia.reintentar} />
              <TemperatureChart pronostico={pronostico.estado} onRetry={pronostico.reintentar} />
              <BestDay
                ubicacion={ubicacion}
                actividad={actividad}
                onActividad={setActividad}
                estado={mejorDia.estado}
                onRetry={mejorDia.reintentar}
              />
            </motion.div>
          </AnimatePresence>
          <NoticiasHome />
        </div>
      </main>
      <Footer />
    </div>
  )
}
