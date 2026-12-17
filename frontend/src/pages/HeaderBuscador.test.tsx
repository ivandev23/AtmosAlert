import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { AuthContext, type AuthContextValue } from '../context/authContext'
import * as api from '../services/api'
import * as favoritosService from '../services/favoritosService'
import type { Ciclon, RespuestaMejorDia, Ubicacion } from '../types'

vi.mock('../components/map/MapaClima', () => ({
  default: ({ onVerPronostico }: { onVerPronostico: (u: Ubicacion, c?: Ciclon) => void }) => (
    <div>
      <span>Mapa</span>
      <button
        type="button"
        onClick={() =>
          onVerPronostico(
            { id: 'caribe', nombre: 'Cartagena', lat: 10.391, lon: -75.479 },
            {
              id: 'cyc-1',
              nombre: 'Tormenta Alfa',
              agencia: 'NHC',
              alerta: 'naranja',
              categoria: 'tormenta',
              esHuracan: false,
              actual: { lat: 11, lon: -75, fecha: '2026-12-14T12:00:00Z', vientoKmh: 85, rafagaKmh: 105, presionHpa: 998, categoria: 'tormenta' },
              trayectoria: [],
              pronostico: [],
              cono: [],
              reporte: null,
            },
          )
        }
      >
        Ver ciclón en pronóstico
      </button>
    </div>
  ),
}))

import Home from './Home'
import AppShell from './AppShell'

const PLACEHOLDER_HEADER = 'Busca una ciudad, un lugar o una actividad'

const LUGAR_MEDELLIN = {
  nombre: 'Medellín',
  region: 'Antioquia',
  pais: 'Colombia',
  codigoPais: 'CO',
  latitud: 6.244,
  longitud: -75.581,
  zonaHoraria: 'America/Bogota',
}

const LUGAR_CALI = {
  nombre: 'Cali',
  region: 'Valle del Cauca',
  pais: 'Colombia',
  codigoPais: 'CO',
  latitud: 3.451,
  longitud: -76.532,
  zonaHoraria: 'America/Bogota',
}

const MEJOR_RESPUESTA: RespuestaMejorDia = {
  actividad: 'correr',
  estadoAlertas: 'sin_cobertura',
  mejorFecha: '2026-12-14',
  dias: [
    {
      fecha: '2026-12-14',
      puntaje: 95,
      recomendacion: 'conviene',
      etiqueta: 'Conviene',
      hayAlerta: false,
      motivo: 'Condiciones ideales.',
      codigoClima: 1,
      probabilidadLluvia: 5,
      limiteLluvia: 30,
      temperaturaMin: 14,
      temperaturaMax: 24,
      limiteTemperaturaMin: 8,
      limiteTemperaturaMax: 24,
      detalle: { lluvia: 100, temperatura: 100, viento: 90, uv: 90 },
    },
  ],
}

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

function stubApi() {
  vi.spyOn(api, 'getPronostico').mockResolvedValue({
    zonaHoraria: 'America/Bogota',
    actual: { actualizado: '2026-12-14T12:00', temperatura: 24, sensacionTermica: 24, humedad: 55, vientoKmh: 10, codigoClima: 1 },
    dias: [{ fecha: '2026-12-14', codigoClima: 1, maxima: 25, minima: 15, probabilidadLluvia: 5, vientoMaxKmh: 10, uv: 4 }],
  })
  vi.spyOn(api, 'getLluvia').mockResolvedValue({
    fuente: 'mock',
    zonaHoraria: 'America/Bogota',
    actualizado: '2026-12-14T12:00',
    ahora: { probabilidadLluvia: 0, precipitacionMm: 0 },
    horas: [],
    dias: [],
  })
  vi.spyOn(api, 'getAlertas').mockResolvedValue({ estado: 'sin_cobertura', alertas: [] })
  vi.spyOn(api, 'getMejorDia').mockResolvedValue(MEJOR_RESPUESTA)
  vi.spyOn(favoritosService, 'listarFavoritos').mockResolvedValue({ maximo: 10, favoritos: [] })
}

function stubMatchMedia(reducido = false) {
  window.matchMedia = ((query: string) => ({
    matches: reducido && query.includes('prefers-reduced-motion'),
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  })) as typeof window.matchMedia
}

describe('Buscador del header hacia el Hero panel', () => {
  beforeEach(() => {
    localStorage.clear()
    stubMatchMedia(false)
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
    stubApi()
  })

  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
    delete (Element.prototype as { scrollIntoView?: unknown }).scrollIntoView
    delete (Element.prototype as { scrollTo?: unknown }).scrollTo
  })

  it('en Home, al buscar con clic en el botón Buscar desplaza al Hero panel con scroll suave y muestra la ciudad', async () => {
    vi.spyOn(api, 'buscarLugares').mockResolvedValue({ fuente: 'mock', lugares: [LUGAR_MEDELLIN] })
    const scrollIntoViewMock = vi.fn()
    Element.prototype.scrollIntoView = scrollIntoViewMock

    const { container } = render(
      <AuthContext value={{ ...AUTH_MOCK, usuario: null, autenticada: false }}>
        <Home />
      </AuthContext>,
    )

    const input = screen.getByPlaceholderText(PLACEHOLDER_HEADER)
    fireEvent.change(input, { target: { value: 'Medellín' } })
    fireEvent.click(screen.getByRole('button', { name: 'Buscar' }))

    const hero = container.querySelector('#inicio')
    expect(hero).toBeTruthy()
    await waitFor(() => {
      expect(container.querySelector('#hero-ciudad')?.textContent).toBe('Medellín')
      expect(scrollIntoViewMock).toHaveBeenCalled()
      expect(scrollIntoViewMock.mock.instances).toContain(hero)
      expect(scrollIntoViewMock).toHaveBeenCalledWith({ behavior: 'smooth', block: 'start' })
    })
  })

  it('en Home, al buscar pulsando Enter desplaza al Hero panel y respeta prefers-reduced-motion', async () => {
    stubMatchMedia(true)
    vi.spyOn(api, 'buscarLugares').mockResolvedValue({ fuente: 'mock', lugares: [LUGAR_CALI] })
    const scrollIntoViewMock = vi.fn()
    Element.prototype.scrollIntoView = scrollIntoViewMock

    const { container } = render(
      <AuthContext value={{ ...AUTH_MOCK, usuario: null, autenticada: false }}>
        <Home />
      </AuthContext>,
    )

    const input = screen.getByPlaceholderText(PLACEHOLDER_HEADER)
    fireEvent.change(input, { target: { value: 'Cali' } })
    fireEvent.keyDown(input, { key: 'Enter' })

    const hero = container.querySelector('#inicio')
    await waitFor(() => {
      expect(container.querySelector('#hero-ciudad')?.textContent).toBe('Cali')
      expect(scrollIntoViewMock.mock.instances).toContain(hero)
      expect(scrollIntoViewMock).toHaveBeenCalledWith({ behavior: 'auto', block: 'start' })
    })
  })

  it('en Home, al hacer clic en una sugerencia del header también lleva al Hero panel aunque sea la misma ciudad', async () => {
    vi.spyOn(api, 'buscarLugares').mockResolvedValue({ fuente: 'mock', lugares: [LUGAR_MEDELLIN] })
    const scrollIntoViewMock = vi.fn()
    Element.prototype.scrollIntoView = scrollIntoViewMock

    const { container } = render(
      <AuthContext value={{ ...AUTH_MOCK, usuario: null, autenticada: false }}>
        <Home />
      </AuthContext>,
    )

    const input = screen.getByPlaceholderText(PLACEHOLDER_HEADER)
    fireEvent.change(input, { target: { value: 'Medellín' } })

    const opcion = await screen.findByRole('option', { name: /medellín/i })
    fireEvent.click(opcion)

    await waitFor(() => {
      expect(container.querySelector('#hero-ciudad')?.textContent).toBe('Medellín')
    })

    scrollIntoViewMock.mockClear()

    fireEvent.change(input, { target: { value: 'Medellín' } })
    const opcion2 = await screen.findByRole('option', { name: /medellín/i })
    fireEvent.click(opcion2)

    const hero = container.querySelector('#inicio')
    await waitFor(() => {
      expect(scrollIntoViewMock.mock.instances).toContain(hero)
    })
  })

  it('en AppShell estando en el Mapa, buscar con clic en el header lleva a la vista del Hero panel con el lugar elegido', async () => {
    vi.spyOn(api, 'buscarLugares').mockResolvedValue({ fuente: 'mock', lugares: [LUGAR_MEDELLIN] })

    const { container } = render(
      <AuthContext value={AUTH_MOCK}>
        <AppShell />
      </AuthContext>,
    )

    expect(screen.getByText('Mapa')).toBeTruthy()

    const input = screen.getByPlaceholderText(PLACEHOLDER_HEADER)
    fireEvent.change(input, { target: { value: 'Medellín' } })
    fireEvent.click(screen.getByRole('button', { name: 'Buscar' }))

    await waitFor(() => {
      expect(container.querySelector('.hero__panel')).toBeTruthy()
      expect(container.querySelector('#hero-ciudad')?.textContent).toBe('Medellín')
    })
  })

  it('en AppShell estando en otra sección (Mejor día), buscar con Enter en el header lleva al Hero panel', async () => {
    stubMatchMedia(true)
    vi.spyOn(api, 'buscarLugares').mockResolvedValue({ fuente: 'mock', lugares: [LUGAR_CALI] })

    const { container } = render(
      <AuthContext value={AUTH_MOCK}>
        <AppShell />
      </AuthContext>,
    )

    fireEvent.click(screen.getByRole('button', { name: 'Mejor día' }))
    await screen.findByRole('heading', { name: /mejor día/i })

    const input = screen.getByPlaceholderText(PLACEHOLDER_HEADER)
    fireEvent.change(input, { target: { value: 'Cali' } })
    fireEvent.keyDown(input, { key: 'Enter' })

    await waitFor(() => {
      expect(container.querySelector('.hero__panel')).toBeTruthy()
      expect(container.querySelector('#hero-ciudad')?.textContent).toBe('Cali')
    })
  })

  it('en AppShell estando en Pronóstico no muestra el header, y al buscar desde otra sección tras ver un ciclón restaura el Hero panel', async () => {
    stubMatchMedia(true)
    vi.spyOn(api, 'buscarLugares').mockResolvedValue({ fuente: 'mock', lugares: [LUGAR_MEDELLIN] })
    const elScrollToMock = vi.fn()
    Element.prototype.scrollTo = elScrollToMock

    const { container } = render(
      <AuthContext value={AUTH_MOCK}>
        <AppShell />
      </AuthContext>,
    )

    // En otras vistas (como Mapa) el header sí está presente
    expect(container.querySelector('.mp-header-wrap')).toBeTruthy()

    // Entramos a pronóstico viendo un ciclón activo: aquí el header desaparece
    fireEvent.click(screen.getByRole('button', { name: /ver ciclón en pronóstico/i }))
    await screen.findByText(/tormenta alfa/i)
    expect(container.querySelector('.hero__panel')).toBeNull()
    expect(container.querySelector('.mp-header-wrap')).toBeNull()
    expect(screen.queryByPlaceholderText(PLACEHOLDER_HEADER)).toBeNull()

    // Volvemos a otra sección, buscamos en el header y regresamos al Hero panel sin el ciclón
    fireEvent.click(screen.getByRole('button', { name: 'Mejor día' }))
    await screen.findByRole('heading', { name: /mejor día/i })
    expect(container.querySelector('.mp-header-wrap')).toBeTruthy()

    const input = screen.getByPlaceholderText(PLACEHOLDER_HEADER)
    fireEvent.change(input, { target: { value: 'Medellín' } })
    fireEvent.keyDown(input, { key: 'Enter' })

    await waitFor(() => {
      expect(container.querySelector('.hero__panel')).toBeTruthy()
      expect(container.querySelector('#hero-ciudad')?.textContent).toBe('Medellín')
      expect(container.querySelector('.mp-header-wrap')).toBeNull()
      expect(elScrollToMock).toHaveBeenCalledWith({ top: 0, behavior: 'auto' })
    })
  })
})
