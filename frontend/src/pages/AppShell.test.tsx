import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import * as api from '../services/api'
import AppShell from './AppShell'

vi.mock('../hooks/useAuth', () => ({
  useAuth: () => ({
    usuario: { id: 'u1', email: 'test@atmos.dev', creadoEn: '2026-12-01T00:00:00Z', nombre: 'Ana' },
    cerrarSesion: vi.fn(),
  }),
}))

vi.mock('../hooks/useUnidad', () => ({
  useUnidad: () => 'C',
}))

vi.mock('../components/map/MapaClima', () => ({
  default: () => <div>Mapa</div>,
}))

vi.mock('../services/favoritosService', () => ({
  listarFavoritos: vi.fn(async () => ({
    maximo: 10,
    favoritos: [
      {
        id: 'fav-bq',
        nombre: 'El Recreo, Barranquilla',
        latitud: 10.985,
        longitud: -74.791,
        actividades: [
          {
            actividad: 'correr',
            lluviaMaximaPct: 30,
            vientoMaximoKmh: 25,
            temperaturaMinimaC: 8,
            temperaturaMaximaC: 34,
            uvMaximo: 8,
          },
        ],
      },
    ],
  })),
  crearFavorito: vi.fn(),
  borrarFavorito: vi.fn(),
  getActividades: vi.fn(async () => []),
}))

vi.mock('../services/api', async (orig) => {
  const actual = await orig<typeof import('../services/api')>()
  return {
    ...actual,
    getPronostico: vi.fn(async (u: { lat: number }) => {
      // Para Barranquilla (lat ~10.98) responde de día despejado; para el lugar inicial responde noche nevada.
      const esBarranquilla = Math.abs(u.lat - 10.985) < 0.1
      return esBarranquilla
        ? {
            zonaHoraria: 'America/Bogota',
            actual: { actualizado: '2026-12-17T15:00', temperatura: 30, sensacionTermica: 32, humedad: 65, vientoKmh: 12, codigoClima: 0 },
            dias: [{ fecha: '2026-12-17', codigoClima: 0, maxima: 31, minima: 25, probabilidadLluvia: 0, vientoMaxKmh: 15, uv: 6 }],
          }
        : {
            zonaHoraria: 'Asia/Tokyo',
            actual: { actualizado: '2026-12-18T05:00', temperatura: -2, sensacionTermica: -5, humedad: 70, vientoKmh: 10, codigoClima: 71 },
            dias: [{ fecha: '2026-12-18', codigoClima: 71, maxima: 2, minima: -3, probabilidadLluvia: 40, vientoMaxKmh: 12, uv: 1 }],
          }
    }),
    getLluvia: vi.fn(async () => ({
      fuente: 'Open-Meteo',
      zonaHoraria: 'Asia/Tokyo',
      actualizado: '2026-12-18T05:00',
      ahora: { probabilidadLluvia: 0, precipitacionMm: 0 },
      horas: [],
      dias: [],
    })),
    getAlertas: vi.fn(async () => ({ estado: 'sin_cobertura', alertas: [] })),
    getAlertasDestacadas: vi.fn(async () => ({ estado: 'ok', alertas: [] })),
    getNoticias: vi.fn(async () => ({
      estado: 'ok',
      noticias: [],
      total: 0,
      pagina: 1,
      limite: 12,
      fuentesDisponibles: [],
      temasDisponibles: [],
    })),
    getMejorDia: vi.fn(async () => ({
      fuente: 'Open-Meteo',
      actividad: 'correr',
      mejorFecha: '2026-12-17',
      estadoAlertas: 'sin_cobertura',
      dias: [],
    })),
  }
})

vi.mock('../services/http', async (orig) => {
  const actual = await orig<typeof import('../services/http')>()
  return {
    ...actual,
    request: vi.fn(async () => ({
      fuente: 'Open-Meteo',
      actividad: 'correr',
      mejorFecha: '2026-12-17',
      estadoAlertas: 'sin_cobertura',
      dias: [{ fecha: '2026-12-17', codigoClima: 0, tempMax: 31, tempMin: 25, limiteTempMin: 8, limiteTempMax: 34, probabilidadLluvia: 0, limiteLluvia: 30, vientoMaxKmh: 15, uvMax: 6, puntaje: 95, cumpleLimites: true, recomendacion: 'conviene', hayAlerta: false, motivo: 'Óptimo' }],
    })),
  }
})

beforeEach(() => {
  // jsdom no incluye IntersectionObserver para framer-motion whileInView
  globalThis.IntersectionObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof IntersectionObserver

  // 20:00 UTC -> Asia/Tokyo es 05:00 (noche), America/Bogota es 15:00 (día).
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-17T20:00:00Z') })
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

describe('AppShell · fondo sincronizado con Lugar a evaluar', () => {
  it('permite volver a la página de inicio desde la barra lateral', () => {
    const rutaInicial = window.location.pathname
    window.history.replaceState({}, '', '/app')
    const desplazarse = vi.spyOn(window, 'scrollTo').mockImplementation(() => {})

    render(<AppShell />)
    fireEvent.click(screen.getByRole('button', { name: 'Inicio' }))

    expect(window.location.pathname).toBe('/')

    desplazarse.mockRestore()
    window.history.replaceState({}, '', rutaInicial)
  })

  it('cambia el cielo de noche a día despejado cuando Lugar a evaluar selecciona un favorito de otra zona horaria', async () => {
    const { container } = render(<AppShell />)

    fireEvent.click(screen.getByRole('button', { name: 'Mejor día' }))

    expect(document.querySelector('.mp-header-wrap')).toBeNull()

    await waitFor(() => {
      expect(container.querySelector('.sky--noche')).not.toBeNull()
    })

    const selector = await screen.findByLabelText(/Lugar a evaluar/i)
    await waitFor(() => {
      expect(selector.querySelectorAll('option').length).toBeGreaterThan(1)
    })

    fireEvent.change(selector, { target: { value: 'fav-bq' } })

    await waitFor(() => {
      expect(container.querySelector('.sky--noche')).toBeNull()
      expect(container.querySelector('.sky__sun')).not.toBeNull()
    })

    fireEvent.click(screen.getByRole('button', { name: 'Favoritos' }))

    expect(document.querySelector('.mp-header-wrap')).toBeNull()
    expect(document.querySelector('.app__sidebar')).not.toBeNull()

    fireEvent.click(screen.getByRole('button', { name: 'Perfil' }))

    expect(document.querySelector('.mp-header-wrap')).toBeNull()
    expect(document.querySelector('.app__sidebar')).not.toBeNull()
  })

  it('al pulsar una alerta global del NWS en la campana abre Pronóstico con la ubicación de esa alerta (no Wichita)', async () => {
    vi.mocked(api.getAlertasDestacadas).mockResolvedValueOnce({
      estado: 'ok',
      alertas: [
        {
          id: 'nws-or-live',
          evento: 'Vigilancia de tormenta invernal',
          tipo: 'vigilancia',
          severidad: 'Severa',
          titular: 'Vigilancia de tormenta invernal vigente',
          zona: 'West Columbia River Gorge of Oregon; Hood River',
          inicio: '2026-12-17T18:53:00Z',
          expira: '2026-12-19T12:00:00Z',
          fuente: 'NWS',
          categoria: 'invierno',
          latitud: 45.581,
          longitud: -122.0104,
        },
      ],
    })

    render(<AppShell />)

    const campana = await screen.findByRole('button', { name: /Alertas, 1 activa/i })
    fireEvent.click(campana)
    fireEvent.click(
      screen.getByRole('button', { name: /Ver detalle de Vigilancia de tormenta invernal/i }),
    )
    fireEvent.click(await screen.findByRole('button', { name: /Ir a la ubicación/i }))

    await waitFor(
      () => {
        const tituloLugar = document.getElementById('hero-ciudad')
        expect(tituloLugar?.textContent).toBe('West Columbia River Gorge of Oregon')
      },
      { timeout: 3500 },
    )

    expect(vi.mocked(api.getPronostico)).toHaveBeenCalledWith(
      expect.objectContaining({ lat: 45.581, lon: -122.0104 }),
      expect.anything(),
    )
    expect(vi.mocked(api.getAlertas)).toHaveBeenCalledWith(
      expect.objectContaining({ lat: 45.581, lon: -122.0104 }),
      expect.anything(),
    )
  })

  it('al pulsar "Ver mejor día" en el Hero de Pronóstico navega a la vista Mejor día', async () => {
    render(<AppShell />)

    fireEvent.click(screen.getByRole('button', { name: 'Pronóstico' }))
    fireEvent.click(await screen.findByRole('button', { name: /Ver mejor día/i }))

    expect(await screen.findByRole('heading', { name: /Mejor día para ir/i })).not.toBeNull()
    expect(await screen.findByLabelText(/Lugar a evaluar/i)).not.toBeNull()
  })
})
