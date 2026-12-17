import { useEffect, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import type { ActividadId, Ubicacion } from '../types'
import { CIUDADES } from '../lib/cities'
import { desplazarAlInicio } from '../lib/router'
import { useAlertas, useLluvia, useMejorDia, usePronostico } from '../hooks/useDatos'
import { useUnidad } from '../hooks/useUnidad'
import { Navbar } from '../components/layout/Navbar'
import { Footer } from '../components/layout/Footer'
import { Hero } from '../components/hero/Hero'
import { AlertBanner } from '../components/alerts/AlertBanner'
import { Metrics } from '../components/metrics/Metrics'
import { RainForecast } from '../components/forecast/RainForecast'
import { TemperatureChart } from '../components/forecast/TemperatureChart'
import { BestDay } from '../components/bestDay/BestDay'

export default function Home() {
  const reducido = useReducedMotion()
  const unidad = useUnidad()
  const [ubicacion, setUbicacion] = useState<Ubicacion>(CIUDADES[0])
  const [actividad, setActividad] = useState<ActividadId>('correr')
  const [irHeroSeq, setIrHeroSeq] = useState(0)

  const pronostico = usePronostico(ubicacion)
  const lluvia = useLluvia(ubicacion)
  const alertas = useAlertas(ubicacion)
  const mejorDia = useMejorDia(ubicacion, actividad, { unidad })

  useEffect(() => {
    if (irHeroSeq === 0) return
    desplazarAlInicio(undefined, '#inicio')
  }, [irHeroSeq])

  const seleccionarDesdeHeader = (u: Ubicacion) => {
    setUbicacion(u)
    setIrHeroSeq((n) => n + 1)
  }

  return (
    <div className="home">
      <div className="home__fondo" aria-hidden="true">
        {reducido ? (
          <img className="home__video" src="/video/videoforhome-poster.webp" alt="" />
        ) : (
          <video
            className="home__video"
            src="/video/videoforhome.mp4"
            poster="/video/videoforhome-poster.webp"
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
        ubicacion={ubicacion}
        onSelectUbicacion={seleccionarDesdeHeader}
        alertas={alertas.estado}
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
        </div>
      </main>
      <Footer />
    </div>
  )
}
