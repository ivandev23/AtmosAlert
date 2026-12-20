import type { ReactNode } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import { ArrowLeft, CalendarCheck, CloudSun, ShieldCheck, Sparkles } from 'lucide-react'
import { navegar } from '../../lib/router'
import { WeatherCloud } from '../ui/WeatherCloud'

interface Props {
  selectorTema?: ReactNode
  children: ReactNode
}

const beneficios = [
  { icon: CloudSun, texto: 'Pronóstico claro y alertas de tu zona al instante.' },
  { icon: CalendarCheck, texto: 'Descubre el mejor día para tu actividad favorita.' },
  { icon: ShieldCheck, texto: 'Guarda tus lugares y mantente siempre preparado.' },
]

export function AuthLayout({ children, selectorTema }: Props) {
  const reducido = useReducedMotion()

  return (
    <div className="auth-page">
      {selectorTema}
      <motion.button
        type="button"
        className="auth__back"
        aria-label="Volver al inicio"
        onClick={() => navegar('/')}
        initial={reducido ? false : { opacity: 0, x: -8 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.4, delay: 0.15 }}
      >
        <ArrowLeft size={22} aria-hidden="true" />
      </motion.button>

      <main className="auth">
        <motion.aside
          className="auth__brand"
          initial={reducido ? false : { opacity: 0, x: -40 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.55, ease: 'easeOut' }}
        >
          <span className="auth__glow auth__glow--1" aria-hidden="true" />
          <span className="auth__glow auth__glow--2" aria-hidden="true" />
          <WeatherCloud className="auth__cloud" />

          <p className="auth__eyebrow"><Sparkles size={16} aria-hidden="true" /> AtmosAlert</p>
          <h1 className="auth__headline">El clima a tu favor, todos los días.</h1>
          <p className="auth__lead">
            Crea tu cuenta y recibe información del clima pensada para tus planes.
          </p>

          <ul className="auth__features">
            {beneficios.map(({ icon: Icon, texto }) => (
              <li key={texto}>
                <Icon size={20} aria-hidden="true" />
                <span>{texto}</span>
              </li>
            ))}
          </ul>
        </motion.aside>

        <section className="auth__panel">
          <motion.div
            className="auth__panel-inner"
            initial={reducido ? false : { opacity: 0, y: 28 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.1, ease: 'easeOut' }}
          >
            {children}
          </motion.div>
        </section>
      </main>
    </div>
  )
}
