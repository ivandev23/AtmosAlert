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

it('comparte el tema entre inicio y login y lo retira en registro y noticias', () => {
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
  fireEvent.change(screen.getByLabelText('Tema'), { target: { value: 'oscuro' } })
  expect(video()).toBe('/video/videodefondo.mp4')
  act(() => navegar('/login'))
  expect((screen.getByLabelText('Tema') as HTMLSelectElement).value).toBe('oscuro')
  expect(document.documentElement.dataset.theme).toBe('dark')

  for (const ruta of ['/registro', '/noticias'] as const) {
    act(() => navegar(ruta))
    expect(document.documentElement.dataset.theme).toBeUndefined()
    expect(screen.queryByLabelText('Tema')).toBeNull()
    act(() => navegar('/'))
    expect(document.documentElement.dataset.theme).toBe('dark')
  }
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
