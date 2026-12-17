import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { Navbar } from './Navbar'

vi.mock('../../hooks/useAuth', () => ({
  useAuth: () => ({
    usuario: null,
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

afterEach(cleanup)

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
