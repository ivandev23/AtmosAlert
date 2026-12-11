import { useEffect, useRef } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { LayoutDashboard, LogIn, LogOut, UserPlus, UserRound, X } from 'lucide-react'
import { navegar } from '../../lib/router'
import { useAuth } from '../../hooks/useAuth'
import { Avatar } from '../ui/Avatar'

interface Props {
  abierto: boolean
  onClose: () => void
}

export function AccountDrawer({ abierto, onClose }: Props) {
  const reducido = useReducedMotion()
  const { usuario, cerrarSesion } = useAuth()
  const panel = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!abierto) return
    const previo = document.activeElement as HTMLElement | null
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    panel.current?.querySelector<HTMLElement>('button, a')?.focus()

    const teclas = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose()
        return
      }
      if (e.key !== 'Tab' || !panel.current) return
      const foco = panel.current.querySelectorAll<HTMLElement>('button, a[href]')
      if (foco.length === 0) return
      const primero = foco[0]
      const ultimo = foco[foco.length - 1]
      if (e.shiftKey && document.activeElement === primero) {
        e.preventDefault()
        ultimo.focus()
      } else if (!e.shiftKey && document.activeElement === ultimo) {
        e.preventDefault()
        primero.focus()
      }
    }
    document.addEventListener('keydown', teclas)
    return () => {
      document.removeEventListener('keydown', teclas)
      document.body.style.overflow = overflow
      previo?.focus()
    }
  }, [abierto, onClose])

  const ir = (e: React.MouseEvent, path: string) => {
    e.preventDefault()
    onClose()
    navegar(path)
  }

  return (
    <AnimatePresence>
      {abierto && (
        <>
          <motion.div
            className="drawer__overlay"
            onClick={onClose}
            initial={reducido ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
          />
          <motion.aside
            ref={panel}
            className="drawer"
            role="dialog"
            aria-modal="true"
            aria-labelledby="drawer-title"
            initial={reducido ? false : { x: '100%' }}
            animate={{ x: 0 }}
            exit={reducido ? undefined : { x: '100%' }}
            transition={{ type: 'tween', duration: 0.28, ease: 'easeOut' }}
          >
            <div className="drawer__head">
              <h2 id="drawer-title" className="drawer__title">Tu cuenta</h2>
              <button type="button" className="icon-btn" onClick={onClose} aria-label="Cerrar menú">
                <X size={22} aria-hidden="true" />
              </button>
            </div>

            <div className="drawer__user">
              {usuario ? (
                <>
                  <Avatar usuario={usuario} tamano={52} className="drawer__avatar" />
                  <p className="drawer__hello">{usuario.nombre ? `Hola, ${usuario.nombre}` : 'Hola'}</p>
                  <p className="muted drawer__email">{usuario.email}</p>
                </>
              ) : (
                <>
                  <span className="drawer__avatar" aria-hidden="true"><UserRound size={32} /></span>
                  <p className="drawer__hello">Hola, visitante</p>
                  <p className="muted">Inicia sesión para guardar tus lugares y actividades.</p>
                </>
              )}
            </div>

            <div className="drawer__actions">
              {usuario ? (
                <>
                  <a href="/app" className="btn btn--primary btn--block" onClick={(e) => ir(e, '/app')}>
                    <LayoutDashboard size={18} aria-hidden="true" /> Ir a mi panel
                  </a>
                  <button
                    type="button"
                    className="btn btn--soft btn--block"
                    onClick={() => {
                      cerrarSesion()
                      onClose()
                    }}
                  >
                    <LogOut size={18} aria-hidden="true" /> Cerrar sesión
                  </button>
                </>
              ) : (
                <>
                  <a href="/login" className="btn btn--primary btn--block" onClick={(e) => ir(e, '/login')}>
                    <LogIn size={18} aria-hidden="true" /> Iniciar sesión
                  </a>
                  <a href="/registro" className="btn btn--soft btn--block" onClick={(e) => ir(e, '/registro')}>
                    <UserPlus size={18} aria-hidden="true" /> Registrarse
                  </a>
                </>
              )}
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  )
}
