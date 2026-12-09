import { useEffect } from 'react'
import Home from './pages/Home'
import Login from './pages/Login'
import Register from './pages/Register'
import AppShell from './pages/AppShell'
import { useRuta } from './hooks/useRuta'

const titulos = {
  '/': 'AtmosAlert',
  '/login': 'Iniciar sesión · AtmosAlert',
  '/registro': 'Crear cuenta · AtmosAlert',
  '/app': 'Panel · AtmosAlert',
}

export default function App() {
  const ruta = useRuta()
  useEffect(() => {
    document.title = titulos[ruta]
  }, [ruta])

  if (ruta === '/login') return <Login />
  if (ruta === '/registro') return <Register />
  if (ruta === '/app') return <AppShell />
  return <Home />
}
