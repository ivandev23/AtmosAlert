import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import * as api from '../../services/api'
import { TarjetaFavorito } from './TarjetaFavorito'

const BASE_FAV = {
  latitud: 4.65,
  longitud: -74.06,
  actividades: [
    { actividad: 'correr' as const, lluviaMaximaPct: 30, vientoMaximoKmh: 25, temperaturaMinimaC: 8, temperaturaMaximaC: 24, uvMaximo: 6 },
  ],
}

describe('TarjetaFavorito', () => {
  afterEach(() => {
    cleanup()
    vi.restoreAllMocks()
  })

  it('si falla el clima de una tarjeta, la otra sigue mostrando el suyo', async () => {
    const onVerPronostico = vi.fn()
    vi.spyOn(api, 'getPronostico').mockImplementation(async (u) => {
      if (u.nombre === 'Falla') throw new Error('Sin servicio')
      return {
        zonaHoraria: 'America/Bogota',
        actual: { actualizado: '2026-12-11T12:00', temperatura: 19, sensacionTermica: 19, humedad: 60, vientoKmh: 10, codigoClima: 1 },
        dias: [{ fecha: '2026-12-11', codigoClima: 1, maxima: 21, minima: 11, probabilidadLluvia: 10, vientoMaxKmh: 12, uv: 5 }],
      }
    })

    render(
      <div>
        <TarjetaFavorito
          favorito={{ ...BASE_FAV, id: 'f1', nombre: 'Falla' }}
          onVerMejorDia={vi.fn()}
          onVerPronostico={onVerPronostico}
          onEditar={vi.fn()}
          onBorrar={vi.fn()}
        />
        <TarjetaFavorito
          favorito={{ ...BASE_FAV, id: 'f2', nombre: 'Parque Ok' }}
          onVerMejorDia={vi.fn()}
          onVerPronostico={onVerPronostico}
          onEditar={vi.fn()}
          onBorrar={vi.fn()}
        />
      </div>,
    )

    await waitFor(() => {
      expect(screen.getByText(/no se pudo cargar el clima/i)).toBeTruthy()
      expect(screen.getByText('19°C')).toBeTruthy()
    })
    const img = document.querySelector('.favorito__foto') as HTMLImageElement | null
    expect(img).not.toBeNull()
    expect(img?.getAttribute('src')).toContain('actividad-correr')

    const btnsPronostico = screen.getAllByRole('button', { name: /pronóstico/i })
    expect(btnsPronostico).toHaveLength(2)
    fireEvent.click(btnsPronostico[1])
    expect(onVerPronostico).toHaveBeenCalledWith(expect.objectContaining({ id: 'f2', nombre: 'Parque Ok' }))
  })
})
