import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import type { Ubicacion } from '../../types'
import { Hero } from './Hero'

afterEach(() => cleanup())

const ubicacionBase: Ubicacion = {
  id: 'sumter',
  nombre: 'Sumter County',
  region: 'Florida',
  pais: 'Estados Unidos',
  lat: 28.7,
  lon: -82.08,
}

describe('Hero · botón de estrella para guardar en favoritos', () => {
  it('muestra la estrella cuando recibe acción de favoritos, llama onAlternar y refleja el estado guardado', () => {
    const onAlternar = vi.fn()
    const { rerender } = render(
      <Hero
        conFondo={false}
        ubicacion={ubicacionBase}
        pronostico={{ status: 'loading' }}
        onSelect={vi.fn()}
        onRetry={vi.fn()}
        favorito={{ esFavorito: false, guardando: false, onAlternar }}
      />,
    )

    const boton = screen.getByRole('button', { name: /Guardar Sumter County en favoritos/i })
    expect(boton.getAttribute('aria-pressed')).toBe('false')
    fireEvent.click(boton)
    expect(onAlternar).toHaveBeenCalledOnce()

    rerender(
      <Hero
        conFondo={false}
        ubicacion={ubicacionBase}
        pronostico={{ status: 'loading' }}
        onSelect={vi.fn()}
        onRetry={vi.fn()}
        favorito={{
          esFavorito: true,
          guardando: false,
          mensaje: 'Guardado en tus favoritos.',
          onAlternar,
        }}
      />,
    )

    const guardado = screen.getByRole('button', { name: /Quitar Sumter County de favoritos/i })
    expect(guardado.getAttribute('aria-pressed')).toBe('true')
    expect(screen.getByText(/Guardado en tus favoritos/i)).not.toBeNull()
  })
})
