import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import App from '../../App'
import { AuthContext, type AuthContextValue } from '../../context/authContext'
import { navegar } from '../../lib/router'

const sesion: AuthContextValue = {
  usuario: null, autenticada: false, aviso: null, limpiarAviso: vi.fn(),
  iniciarSesion: vi.fn(), registrar: vi.fn(), cerrarSesion: vi.fn(), actualizarUsuario: vi.fn(),
}

afterEach(() => {
  cleanup()
  localStorage.clear()
  history.replaceState({}, '', '/')
  vi.unstubAllGlobals()
})

it('comparte el tema entre inicio, login y noticias y lo retira en registro', () => {
  // Mantiene el pronóstico en espera para probar la navegación sin depender de la red.
  vi.stubGlobal('fetch', () => new Promise(() => {}))
  vi.stubGlobal('scrollTo', vi.fn())
  vi.stubGlobal('IntersectionObserver', class {
    observe() {}
    unobserve() {}
    disconnect() {}
  })
  render(<AuthContext value={sesion}><App /></AuthContext>)
  const video = () => document.querySelector('.home__video')?.getAttribute('src')
  expect(video()).toBe('/video/videoforhome.mp4')
  fireEvent.click(screen.getByLabelText('Tema'))
  fireEvent.click(screen.getByRole('option', { name: 'Oscuro' }))
  expect(video()).toBe('/video/videodefondo.mp4')
  for (const ruta of ['/login', '/noticias', '/'] as const) {
    act(() => navegar(ruta))
    expect(screen.getByLabelText('Tema').textContent).toBe('Oscuro')
    expect(document.documentElement.dataset.theme).toBe('dark')
  }
  act(() => navegar('/registro'))
  expect(document.documentElement.dataset.theme).toBeUndefined()
  expect(screen.queryByLabelText('Tema')).toBeNull()
})

it('limpia el tema inicial si una sesión activa redirige del login al panel', () => {
  history.replaceState({}, '', '/login')
  document.documentElement.dataset.theme = 'dark'
  vi.stubGlobal('fetch', () => new Promise(() => {}))
  vi.stubGlobal('scrollTo', vi.fn())
  const usuario = { id: '1', email: 'ana@example.org', creadoEn: '2026-01-01', nombre: 'Ana', unidadTemperatura: 'C' as const }
  render(<AuthContext value={{ ...sesion, autenticada: true, usuario }}><App /></AuthContext>)
  expect(location.pathname).toBe('/app')
  expect(document.documentElement.dataset.theme).toBeUndefined()
  expect(screen.queryByLabelText('Tema')).toBeNull()
})
