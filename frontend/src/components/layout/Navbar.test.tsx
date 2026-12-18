import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import type { Alerta } from '../../types'
import * as api from '../../services/api'
import { Navbar } from './Navbar'

vi.mock('../../services/api', async (orig) => {
  const actual = await orig<typeof import('../../services/api')>()
  return {
    ...actual,
    buscarLugares: vi.fn(async () => ({ fuente: 'mock', lugares: [] })),
    getNoticias: vi.fn(async () => ({
      estado: 'ok',
      noticias: [
        {
          id: 'rel-1',
          titulo: 'Nieve y hielo complican rutas regionales',
          descripcion: 'Autoridades recomiendan precaución en autopistas.',
          enlace: 'https://fuente.ej/rel-1',
          fuente: 'EFEverde',
          fuenteId: 'efeverde',
          publicadaEn: '2026-12-17T16:00:00Z',
          tema: 'invierno',
          imagenUrl: 'https://img.ej/rel-1.jpg',
        },
      ],
      total: 1,
      pagina: 1,
      limite: 4,
      fuentesDisponibles: ['EFEverde'],
      temasDisponibles: ['invierno'],
    })),
  }
})

vi.mock('../../hooks/useAuth', () => ({
  useAuth: () => ({
    usuario: null,
    cerrarSesion: vi.fn(),
  }),
}))

vi.mock('../hero/BuscadorLugares', () => ({
  BuscadorLugares: ({ onSelect }: { onSelect: (u: {
    id: string
    nombre: string
    pais: string
    lat: number
    lon: number
  }) => void }) => (
    <button
      type="button"
      onClick={() => onSelect({
        id: 'madrid',
        nombre: 'Madrid',
        pais: 'España',
        lat: 40.4168,
        lon: -3.7038,
      })}
    >
      Buscar Madrid
    </button>
  ),
}))

const alertasEjemplo: Alerta[] = [
  {
    id: 'nws-1',
    evento: 'Aviso de clima invernal',
    eventoOriginal: 'Winter Weather Advisory',
    tipo: 'aviso_informativo',
    severidad: 'Moderada',
    titular: 'Aviso de clima invernal vigente',
    zona: 'Antrim; Kalkaska',
    inicio: '2026-12-17T18:53:00Z',
    expira: '2026-12-18T18:00:00Z',
    fuente: 'NWS',
    categoria: 'invierno',
    descripcion: 'Nieve ligera durante la tarde.',
    recomendacion: 'Reduce la velocidad al conducir.',
    traduccionAutomatica: true,
  },
  {
    id: 'nws-2',
    evento: 'Aviso de viento fuerte',
    eventoOriginal: 'Wind Advisory',
    tipo: 'aviso_informativo',
    severidad: 'Menor',
    titular: 'Aviso de viento fuerte vigente',
    zona: 'Antrim',
    inicio: '2026-12-17T18:53:00Z',
    expira: '2026-12-18T12:00:00Z',
    fuente: 'NWS',
    categoria: 'viento',
    descripcion: 'Ráfagas de hasta 70 km/h.',
    recomendacion: 'Asegura objetos ligeros en exteriores.',
  },
]

beforeEach(() => {
  localStorage.clear()
  window.history.replaceState({}, '', '/app')
  HTMLDialogElement.prototype.showModal = vi.fn(function (this: HTMLDialogElement) {
    this.setAttribute('open', '')
  })
  HTMLDialogElement.prototype.close = vi.fn(function (this: HTMLDialogElement) {
    this.removeAttribute('open')
  })
})

afterEach(() => {
  cleanup()
  localStorage.clear()
})

describe('Navbar · selección desde el buscador', () => {
  it('abre la vista de pronóstico en modo aplicación', () => {
    const onSelectUbicacion = vi.fn()
    const onCambiarVista = vi.fn()

    render(
      <Navbar
        onSelectUbicacion={onSelectUbicacion}
        onCambiarVista={onCambiarVista}
        vistaActual="mapa"
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: 'Buscar Madrid' }))

    expect(onSelectUbicacion).toHaveBeenCalledWith(expect.objectContaining({ nombre: 'Madrid' }))
    expect(onCambiarVista).toHaveBeenCalledWith('pronostico')
  })
})

describe('Navbar · panel rápido de alertas en la campana', () => {
  it('muestra el conteo de no leídas, abre el panel con detalle y noticias relacionadas y descuenta al marcar leída', async () => {
    const onCambiarVista = vi.fn()
    render(
      <Navbar
        ubicacion={{ id: 'echo', nombre: 'Echo Township', codigoPais: 'US', lat: 45.0, lon: -85.1 }}
        alertas={{ status: 'ready', data: { estado: 'ok', alertas: alertasEjemplo } }}
        vistaActual="mapa"
        onCambiarVista={onCambiarVista}
      />,
    )

    const campana = screen.getByRole('button', { name: /Alertas, 2 activas/i })
    expect(campana.textContent).toContain('2')

    fireEvent.click(campana)

    expect(onCambiarVista).not.toHaveBeenCalled()
    expect(screen.getByRole('dialog', { name: /Alertas actuales en Echo Township/i })).not.toBeNull()
    expect(screen.getByText('Aviso de viento fuerte')).not.toBeNull()

    const botonDetalle = screen.getByRole('button', { name: /Ver detalle de Aviso de clima invernal/i })
    fireEvent.click(botonDetalle)

    expect(screen.getByText(/Nieve ligera durante la tarde/i)).not.toBeNull()
    expect(screen.getByText(/Reduce la velocidad al conducir/i)).not.toBeNull()
    expect(await screen.findByText(/Nieve y hielo complican rutas regionales/i)).not.toBeNull()

    const noticiaEnlace = screen.getByRole('link', { name: /Nieve y hielo complican rutas regionales/i })
    expect(noticiaEnlace.getAttribute('href')).toBe('https://fuente.ej/rel-1')
    expect(noticiaEnlace.getAttribute('target')).toBe('_blank')

    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.getByRole('button', { name: /Alertas, 1 activa/i }).textContent).toContain('1')
  })

  it('muestra "No hay alertas activas" cuando no hay ninguna alerta y navega a /noticias desde el panel', async () => {
    render(
      <Navbar
        ubicacion={{ id: 'echo', nombre: 'Echo Township', codigoPais: 'US', lat: 45.0, lon: -85.1 }}
        alertas={{ status: 'ready', data: { estado: 'ok', alertas: [] } }}
        alertasGlobales={{ status: 'ready', data: { estado: 'ok', alertas: [] } }}
        vistaActual="mapa"
        onCambiarVista={vi.fn()}
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: /Alertas, sin alertas activas/i }))
    expect(screen.getByText(/No hay alertas activas/i)).not.toBeNull()
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.queryByRole('dialog', { name: /Alertas actuales/i })).toBeNull()
  })

  it('al pulsar "Ver todas las noticias" en el panel navega a /noticias con el tema del evento aplicado', async () => {
    render(
      <Navbar
        ubicacion={{ id: 'echo', nombre: 'Echo Township', codigoPais: 'US', lat: 45.0, lon: -85.1 }}
        alertas={{ status: 'ready', data: { estado: 'ok', alertas: [alertasEjemplo[0]] } }}
        vistaActual="mapa"
        onCambiarVista={vi.fn()}
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: /Alertas, 1 activa/i }))
    fireEvent.click(screen.getByRole('button', { name: /Ver detalle de Aviso de clima invernal/i }))

    const btnTodas = await screen.findByRole('button', { name: /Ver todas las noticias/i })
    fireEvent.click(btnTodas)

    expect(window.location.pathname).toBe('/noticias')
    expect(window.location.search).toBe('?tema=invierno')
  })

  it('informa cuando falla la consulta de alertas con botón Reintentar en vez de decir sin alertas', () => {
    const onReintentar = vi.fn()
    render(
      <Navbar
        ubicacion={{ id: 'echo', nombre: 'Echo Township', codigoPais: 'US', lat: 45.0, lon: -85.1 }}
        alertas={{ status: 'ready', data: { estado: 'no_disponible', alertas: [] } }}
        vistaActual="mapa"
        onCambiarVista={vi.fn()}
        onReintentarAlertas={onReintentar}
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: /Alertas/i }))

    expect(screen.getByText(/No se pudieron consultar las alertas/i)).not.toBeNull()
    expect(screen.queryByText(/Sin alertas vigentes/i)).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: /Reintentar/i }))
    expect(onReintentar).toHaveBeenCalledOnce()
  })

  it('muestra alertas globales del NWS en la campana cuando la ubicación actual no tiene cobertura', () => {
    render(
      <Navbar
        ubicacion={{
          id: 'archipelago',
          nombre: 'The Archipelago Township',
          codigoPais: 'CA',
          lat: 45.3,
          lon: -80.1,
        }}
        alertas={{ status: 'ready', data: { estado: 'sin_cobertura', alertas: [] } }}
        alertasGlobales={{ status: 'ready', data: { estado: 'ok', alertas: alertasEjemplo } }}
        vistaActual="mapa"
        onCambiarVista={vi.fn()}
      />,
    )

    const campana = screen.getByRole('button', { name: /Alertas, 2 activas/i })
    expect(campana.textContent).toContain('2')

    fireEvent.click(campana)

    expect(screen.getByText(/Sin cobertura de alertas oficiales para este lugar/i)).not.toBeNull()
    expect(screen.getByText(/Alertas vigentes en EE\. UU\. \(NWS\)/i)).not.toBeNull()
    expect(screen.getByText(/Antrim; Kalkaska/i)).not.toBeNull()

    fireEvent.click(screen.getByRole('button', { name: /Ver detalle de Aviso de clima invernal/i }))
    expect(screen.getByText(/Nieve ligera durante la tarde/i)).not.toBeNull()
    expect(screen.getByText(/Reduce la velocidad al conducir/i)).not.toBeNull()
  })

  it('informa cuando falla la consulta de alertas globales con botón Reintentar', () => {
    const onReintentarGlobales = vi.fn()
    render(
      <Navbar
        ubicacion={{ id: 'bogota', nombre: 'Bogotá', codigoPais: 'CO', lat: 4.61, lon: -74.08 }}
        alertas={{ status: 'ready', data: { estado: 'sin_cobertura', alertas: [] } }}
        alertasGlobales={{ status: 'ready', data: { estado: 'no_disponible', alertas: [] } }}
        vistaActual="mapa"
        onCambiarVista={vi.fn()}
        onReintentarAlertasGlobales={onReintentarGlobales}
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: /Alertas/i }))

    expect(screen.getByText(/No se pudieron consultar las alertas globales del NWS/i)).not.toBeNull()
    fireEvent.click(screen.getByRole('button', { name: /Reintentar alertas globales/i }))
    expect(onReintentarGlobales).toHaveBeenCalledOnce()
  })

  it('al pulsar una alerta global con coordenadas abre su panel y permite ir al pronóstico de esa ubicación', async () => {
    const onSelectUbicacion = vi.fn()
    const onCambiarVista = vi.fn()
    const alertaConCoords: Alerta = {
      id: 'nws-or-1',
      evento: 'Vigilancia de tormenta invernal',
      tipo: 'vigilancia',
      severidad: 'Severa',
      titular: 'Vigilancia vigente',
      zona: 'West Columbia River Gorge of Oregon; Hood River',
      inicio: '2026-12-17T18:53:00Z',
      expira: '2026-12-19T12:00:00Z',
      fuente: 'NWS',
      categoria: 'invierno',
      latitud: 45.7,
      longitud: -121.6,
    }

    render(
      <Navbar
        ubicacion={{ id: 'bogota', nombre: 'Bogotá', codigoPais: 'CO', lat: 4.61, lon: -74.08 }}
        onSelectUbicacion={onSelectUbicacion}
        alertas={{ status: 'ready', data: { estado: 'sin_cobertura', alertas: [] } }}
        alertasGlobales={{ status: 'ready', data: { estado: 'ok', alertas: [alertaConCoords] } }}
        vistaActual="mapa"
        onCambiarVista={onCambiarVista}
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: /Alertas, 1 activa/i }))
    fireEvent.click(screen.getByRole('button', { name: /Ver detalle de Vigilancia de tormenta invernal/i }))

    const btnPronostico = await screen.findByRole('button', { name: /Ir a la ubicación/i })
    fireEvent.click(btnPronostico)

    await waitFor(() => {
      expect(onSelectUbicacion).toHaveBeenCalledWith(
        expect.objectContaining({
          lat: 45.7,
          lon: -121.6,
          codigoPais: 'US',
          nombre: 'West Columbia River Gorge of Oregon',
        }),
      )
      expect(onCambiarVista).toHaveBeenCalledWith('pronostico')
    })
  })

  it('al pulsar el botón directo "Ir a la ubicación" en la campana navega directo al pronóstico, cierra el menú y la marca leída', async () => {
    const onSelectUbicacion = vi.fn()
    const onCambiarVista = vi.fn()
    const alertaConCoords: Alerta = {
      id: 'nws-or-directo',
      evento: 'Vigilancia de tormenta invernal',
      tipo: 'vigilancia',
      severidad: 'Severa',
      titular: 'Vigilancia vigente',
      zona: 'West Columbia River Gorge of Oregon; Hood River',
      inicio: '2026-12-17T18:53:00Z',
      expira: '2026-12-19T12:00:00Z',
      fuente: 'NWS',
      categoria: 'invierno',
      latitud: 45.7,
      longitud: -121.6,
    }

    render(
      <Navbar
        ubicacion={{ id: 'bogota', nombre: 'Bogotá', codigoPais: 'CO', lat: 4.61, lon: -74.08 }}
        onSelectUbicacion={onSelectUbicacion}
        alertas={{ status: 'ready', data: { estado: 'sin_cobertura', alertas: [] } }}
        alertasGlobales={{ status: 'ready', data: { estado: 'ok', alertas: [alertaConCoords] } }}
        vistaActual="mapa"
        onCambiarVista={onCambiarVista}
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: /Alertas, 1 activa/i }))
    fireEvent.click(screen.getByRole('button', { name: /Ir a la ubicación de Vigilancia de tormenta invernal/i }))

    await waitFor(() => {
      expect(onSelectUbicacion).toHaveBeenCalledWith(
        expect.objectContaining({
          lat: 45.7,
          lon: -121.6,
          codigoPais: 'US',
          nombre: 'West Columbia River Gorge of Oregon',
        }),
      )
      expect(onCambiarVista).toHaveBeenCalledWith('pronostico')
    })

    expect(screen.queryByRole('dialog', { name: /Alertas actuales/i })).toBeNull()
    expect(screen.getByRole('button', { name: /Alertas, todas leídas/i })).not.toBeNull()
  })

  it('si la alerta global no trae coordenadas resuelve la zona con buscarLugares desde el panel y navega al pronóstico', async () => {
    const onSelectUbicacion = vi.fn()
    const onCambiarVista = vi.fn()
    vi.mocked(api.buscarLugares).mockResolvedValueOnce({
      fuente: 'mock',
      lugares: [
        {
          nombre: 'Antrim County',
          region: 'Michigan',
          pais: 'Estados Unidos',
          codigoPais: 'US',
          latitud: 44.99,
          longitud: -85.14,
          zonaHoraria: 'America/Detroit',
        },
      ],
    })

    render(
      <Navbar
        ubicacion={{ id: 'wichita', nombre: 'Wichita', codigoPais: 'US', lat: 37.68, lon: -97.33 }}
        onSelectUbicacion={onSelectUbicacion}
        alertas={{ status: 'ready', data: { estado: 'ok', alertas: [] } }}
        alertasGlobales={{ status: 'ready', data: { estado: 'ok', alertas: [alertasEjemplo[0]] } }}
        vistaActual="mapa"
        onCambiarVista={onCambiarVista}
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: /Alertas, 1 activa/i }))
    fireEvent.click(screen.getByRole('button', { name: /Ver detalle de Aviso de clima invernal/i }))
    fireEvent.click(await screen.findByRole('button', { name: /Ir a la ubicación/i }))

    await waitFor(() => {
      expect(api.buscarLugares).toHaveBeenCalledWith('Antrim', 'US')
      expect(onSelectUbicacion).toHaveBeenCalledWith(
        expect.objectContaining({
          nombre: 'Antrim County',
          lat: 44.99,
          lon: -85.14,
          codigoPais: 'US',
        }),
      )
      expect(onCambiarVista).toHaveBeenCalledWith('pronostico')
    })
  })
})
