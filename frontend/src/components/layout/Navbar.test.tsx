import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import type { Alerta } from '../../types'
import { Navbar } from './Navbar'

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
  HTMLDialogElement.prototype.showModal = vi.fn(function (this: HTMLDialogElement) {
    this.setAttribute('open', '')
  })
  HTMLDialogElement.prototype.close = vi.fn(function (this: HTMLDialogElement) {
    this.removeAttribute('open')
  })
})

afterEach(() => cleanup())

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
  it('muestra el conteo, abre las alertas actuales desde la campana y permite abrir su detalle sin cambiar de vista', () => {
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
})
