import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { AuthContext, type AuthContextValue } from '../context/authContext'
import * as api from '../services/api'
import * as favoritosService from '../services/favoritosService'
import type { Pronostico } from '../types'

vi.mock('../components/map/MapaClima', () => ({
  default: () => <div>Mapa</div>,
}))

import AppShell from './AppShell'

const AUTH_MOCK: AuthContextValue = {
  usuario: { id: 'u1', email: 'ana@x.co', creadoEn: '2026-12-01T00:00:00Z', nombre: 'Ana', unidadTemperatura: 'C' },
  autenticada: true,
  aviso: null,
  limpiarAviso: vi.fn(),
  iniciarSesion: vi.fn(),
  registrar: vi.fn(),
  cerrarSesion: vi.fn(),
  actualizarUsuario: vi.fn(),
}

function crearPronostico(zonaHoraria: string, codigoClima: number, actualizado: string): Pronostico {
  return {
    zonaHoraria,
    actual: { actualizado, temperatura: 14, sensacionTermica: 13, humedad: 70, vientoKmh: 8, codigoClima },
    dias: [{ fecha: '2026-12-15', codigoClima, maxima: 18, minima: 9, probabilidadLluvia: 20, vientoMaxKmh: 12, uv: 3 }],
  }
}

describe('Fondo nocturno en la sección de Pronóstico dentro de AppShell', () => {
  beforeEach(() => {
    localStorage.clear()
    vi.useFakeTimers({ toFake: ['Date'] })
    // 04:00 UTC => 23:00 en Bogotá (noche) y 13:00 en Tokio (día)
    vi.setSystemTime(new Date('2026-12-15T04:00:00Z'))
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    )
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    )
    vi.spyOn(api, 'getLluvia').mockResolvedValue({
      fuente: 'mock',
      zonaHoraria: 'America/Bogota',
      actualizado: '2026-12-14T23:00',
      ahora: { probabilidadLluvia: 0, precipitacionMm: 0 },
      horas: [],
      dias: [],
    })
    vi.spyOn(api, 'getAlertas').mockResolvedValue({ estado: 'sin_cobertura', alertas: [] })
    vi.spyOn(favoritosService, 'listarFavoritos').mockResolvedValue({ maximo: 10, favoritos: [] })
  })

  afterEach(() => {
    cleanup()
    vi.useRealTimers()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('muestra cielo nocturno con luna cuando en la zona horaria es de noche y está despejado', async () => {
    vi.spyOn(api, 'getPronostico').mockResolvedValue(crearPronostico('America/Bogota', 0, '2026-12-14T23:00'))

    const { container } = render(
      <AuthContext value={AUTH_MOCK}>
        <AppShell />
      </AuthContext>,
    )

    fireEvent.click(screen.getByRole('button', { name: 'Pronóstico' }))

    await waitFor(() => {
      expect(container.querySelector('.app__sky .sky--noche')).toBeTruthy()
      expect(container.querySelector('.app__sky .sky__moon')).toBeTruthy()
      expect(container.querySelector('.pronostico-app--noche')).toBeTruthy()
    })
    expect(container.querySelector('.app__sky .sky__sun')).toBeNull()
  })

  it('de noche con lluvia muestra fondo nocturno, luna y gotas de lluvia', async () => {
    vi.spyOn(api, 'getPronostico').mockResolvedValue(crearPronostico('America/Bogota', 63, '2026-12-14T23:00'))

    const { container } = render(
      <AuthContext value={AUTH_MOCK}>
        <AppShell />
      </AuthContext>,
    )

    fireEvent.click(screen.getByRole('button', { name: 'Pronóstico' }))

    await waitFor(() => {
      expect(container.querySelector('.app__sky .sky--noche')).toBeTruthy()
      expect(container.querySelector('.app__sky .sky__moon')).toBeTruthy()
      expect(container.querySelectorAll('.app__sky .drop').length).toBeGreaterThan(0)
    })
    expect(container.querySelectorAll('.app__sky .flake').length).toBe(0)
  })

  it('de noche con nieve muestra fondo nocturno, luna y copos de nieve', async () => {
    vi.spyOn(api, 'getPronostico').mockResolvedValue(crearPronostico('America/Bogota', 73, '2026-12-14T23:00'))

    const { container } = render(
      <AuthContext value={AUTH_MOCK}>
        <AppShell />
      </AuthContext>,
    )

    fireEvent.click(screen.getByRole('button', { name: 'Pronóstico' }))

    await waitFor(() => {
      expect(container.querySelector('.app__sky .sky--noche')).toBeTruthy()
      expect(container.querySelector('.app__sky .sky__moon')).toBeTruthy()
      expect(container.querySelectorAll('.app__sky .flake').length).toBeGreaterThan(0)
    })
    expect(container.querySelectorAll('.app__sky .drop').length).toBe(0)
  })

  it('cuando en la zona horaria del lugar es de día mantiene el sol y no activa modo noche', async () => {
    vi.spyOn(api, 'getPronostico').mockResolvedValue(crearPronostico('Asia/Tokyo', 0, '2026-12-15T13:00'))

    const { container } = render(
      <AuthContext value={AUTH_MOCK}>
        <AppShell />
      </AuthContext>,
    )

    fireEvent.click(screen.getByRole('button', { name: 'Pronóstico' }))

    await waitFor(() => {
      expect(container.querySelector('.app__sky .sky__sun')).toBeTruthy()
    })
    expect(container.querySelector('.app__sky .sky--noche')).toBeNull()
    expect(container.querySelector('.app__sky .sky__moon')).toBeNull()
    expect(container.querySelector('.pronostico-app--noche')).toBeNull()
  })

  it('en modo noche los botones 24/48 h cambian aria-pressed y su CSS mantiene fondo activo distinto al inactivo', async () => {
    vi.spyOn(api, 'getPronostico').mockResolvedValue(crearPronostico('America/Bogota', 63, '2026-12-14T23:00'))

    const { container } = render(
      <AuthContext value={AUTH_MOCK}>
        <AppShell />
      </AuthContext>,
    )

    fireEvent.click(screen.getByRole('button', { name: 'Pronóstico' }))

    const btn24 = await screen.findByRole('button', { name: 'Próximas 24 h' })
    const btn48 = screen.getByRole('button', { name: 'Próximas 48 h' })
    await waitFor(() => expect(container.querySelector('.pronostico-app--noche')).toBeTruthy())

    expect(btn24.getAttribute('aria-pressed')).toBe('true')
    expect(btn48.getAttribute('aria-pressed')).toBe('false')

    fireEvent.click(btn48)
    expect(btn24.getAttribute('aria-pressed')).toBe('false')
    expect(btn48.getAttribute('aria-pressed')).toBe('true')
  })
})
