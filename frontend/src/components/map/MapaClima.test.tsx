import type { ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import MapaClima from './MapaClima'

vi.mock('react-leaflet', () => ({
  MapContainer: ({ children }: { children?: ReactNode }) => <div data-testid="mapa-leaflet">{children}</div>,
  TileLayer: () => null,
  WMSTileLayer: () => null,
  CircleMarker: () => null,
  Marker: () => null,
  Polyline: () => null,
  Polygon: () => null,
  Popup: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
  useMap: () => ({
    getBounds: () => ({
      getSouth: () => 10,
      getWest: () => -100,
      getNorth: () => 50,
      getEast: () => -60,
    }),
    getCenter: () => ({ lat: 38, lng: -96 }),
    getZoom: () => 4,
    getSize: () => ({ x: 1024, y: 720 }),
    latLngToContainerPoint: () => ({ x: 500, y: 360 }),
    on: vi.fn(),
    off: vi.fn(),
    flyTo: vi.fn(),
    setView: vi.fn(),
    zoomIn: vi.fn(),
    zoomOut: vi.fn(),
    invalidateSize: vi.fn(),
    attributionControl: {
      addAttribution: vi.fn(),
      removeAttribution: vi.fn(),
    },
  }),
  useMapEvents: () => null,
}))

vi.mock('../../hooks/useFetch', () => ({
  useFetch: (clave: string | null) => {
    if (clave?.startsWith('ciclones')) {
      return {
        estado: {
          status: 'ready',
          data: {
            estado: 'ok',
            fuente: 'GDACS',
            ciclones: [
              {
                id: 'tc-bertrand',
                nombre: 'Bertrand',
                cuenca: 'AL',
                categoria: 'TS',
                alerta: 'orange',
                actual: {
                  lat: 20.5,
                  lon: -72.0,
                  tiempo: '2026-12-17T18:00:00Z',
                  vientoKmh: 95,
                  presionHpa: 995,
                  categoria: 'TS',
                },
                trayectoria: [],
                pronostico: [],
                cono: [],
              },
            ],
          },
        },
        reintentar: vi.fn(),
      }
    }
    if (clave?.startsWith('lluvia-tiempos')) {
      return {
        estado: {
          status: 'ready',
          data: { fuente: 'nasa', disponibles: ['2026-12-17T18:00:00Z'] },
        },
        reintentar: vi.fn(),
      }
    }
    return {
      estado: { status: 'loading' },
      reintentar: vi.fn(),
    }
  },
}))

beforeEach(() => {
  globalThis.ResizeObserver = class {
    observe() {}
    disconnect() {}
    unobserve() {}
  } as unknown as typeof ResizeObserver
})

afterEach(() => cleanup())

describe('MapaClima · botón Sin capas', () => {
  it('oculta el aviso de ciclón activo cuando se presiona Sin capas', () => {
    render(<MapaClima />)

    expect(screen.getByText(/Ciclón activo:/i)).not.toBeNull()

    fireEvent.click(screen.getByRole('button', { name: 'Sin capas' }))

    expect(screen.queryByText(/Ciclón activo:/i)).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: 'Lluvia' }))
    expect(screen.getByText(/Ciclón activo:/i)).not.toBeNull()

    fireEvent.click(screen.getByRole('button', { name: 'Ciclones' }))
    expect(screen.getByText(/Ciclón activo:/i)).not.toBeNull()
  })
})
