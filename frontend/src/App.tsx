import { useEffect } from 'react'
import Home from './pages/Home'
import Login from './pages/Login'
import Register from './pages/Register'
import AppShell from './pages/AppShell'
import { useRuta } from './hooks/useRuta'
import { useAuth } from './hooks/useAuth'
import { navegar, type Ruta } from './lib/router'

const titulos = {
  '/': 'AtmosAlert',
  '/login': 'Iniciar sesión · AtmosAlert',
  '/registro': 'Crear cuenta · AtmosAlert',
  '/app': 'Panel · AtmosAlert',
}

/** Cambia de ruta sin dejar la anterior en el historial (el botón Atrás no vuelve a la ruta bloqueada). */
function Redirigir({ a }: { a: Ruta }) {
  useEffect(() => navegar(a, { reemplazar: true }), [a])
  return null
}

export default function App() {
  const ruta = useRuta()
  const { autenticada } = useAuth()
  useEffect(() => {
    document.title = titulos[ruta]
  }, [ruta])

  // Ruta protegida: sin sesión no se entra al panel.
  if (ruta === '/app') return autenticada ? <AppShell /> : <Redirigir a="/login" />
  // Con sesión no tiene sentido ver login ni registro.
  if (ruta === '/login' || ruta === '/registro') {
    if (autenticada) return <Redirigir a="/app" />
    return ruta === '/login' ? <Login /> : <Register />
  }
  return <Home />
}
