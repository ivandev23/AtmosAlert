import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import type { Favorito, Ubicacion } from '../../types'
import { SelectorLugar } from './SelectorLugar'

const UBICACION: Ubicacion = { id: 'wichita', nombre: 'Wichita', lat: 37.68, lon: -97.33 }
const FAVORITOS: Favorito[] = [
  {
    id: 'fav-1',
    nombre: 'Parque Simón',
    latitud: 4.65,
    longitud: -74.09,
    actividades: [
      { actividad: 'picnic', lluviaMaximaPct: 15, vientoMaximoKmh: 20, temperaturaMinimaC: 16, temperaturaMaximaC: 30, uvMaximo: 7 },
    ],
  },
]

describe('SelectorLugar', () => {
  afterEach(() => cleanup())

  it('muestra Lugar actual como opción inicial y permite elegir un favorito', () => {
    const onSeleccionar = vi.fn()
    render(
      <SelectorLugar
        ubicacion={UBICACION}
        favoritos={FAVORITOS}
        favoritoId={null}
        onSeleccionar={onSeleccionar}
      />,
    )

    const select = screen.getByLabelText(/lugar/i) as HTMLSelectElement
    expect(select.value).toBe('')
    expect(screen.getByRole('option', { name: /lugar actual/i })).toBeTruthy()
    expect(screen.getByRole('option', { name: 'Parque Simón' })).toBeTruthy()

    fireEvent.change(select, { target: { value: 'fav-1' } })
    expect(onSeleccionar).toHaveBeenCalledWith(FAVORITOS[0])

    fireEvent.change(select, { target: { value: '' } })
    expect(onSeleccionar).toHaveBeenLastCalledWith(null)
  })
})
