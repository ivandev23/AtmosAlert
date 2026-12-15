import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen, within } from '@testing-library/react'
import type { RespuestaLluvia, Ubicacion } from '../../types'
import { RainForecast } from './RainForecast'

beforeEach(() => {
  vi.stubGlobal('IntersectionObserver', class {
    observe() {}
    unobserve() {}
    disconnect() {}
  })
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const ubicacion = { nombre: 'Bogotá', lat: 4.6, lon: -74.1 } as Ubicacion

const lluvia: RespuestaLluvia = {
  fuente: 'mock',
  zonaHoraria: 'America/Bogota',
  actualizado: '2026-12-14T08:00',
  ahora: { probabilidadLluvia: 0, precipitacionMm: 0 },
  horas: [],
  dias: [
    { fecha: '2026-12-14', probabilidadMaxLluvia: 5, precipitacionMm: 0 },
    { fecha: '2026-12-15', probabilidadMaxLluvia: 40, precipitacionMm: 0.4 },
    { fecha: '2026-12-16', probabilidadMaxLluvia: 70, precipitacionMm: 3 },
    { fecha: '2026-12-17', probabilidadMaxLluvia: 95, precipitacionMm: 14 },
  ],
}

function filas() {
  const lista = screen.getByRole('list', { name: /resumen de lluvia de 7 días/i })
  return within(lista).getAllByRole('listitem')
}

describe('RainForecast · 7 días', () => {
  it('ya no muestra barras de precipitación', () => {
    const { container } = render(
      <RainForecast ubicacion={ubicacion} lluvia={{ status: 'ready', data: lluvia }} onRetry={() => {}} />,
    )
    expect(container.querySelector('.lluvia__dia-barra')).toBeNull()
  })

  it('cada día muestra la nubecita de su intensidad y conserva sus datos', () => {
    render(<RainForecast ubicacion={ubicacion} lluvia={{ status: 'ready', data: lluvia }} onRetry={() => {}} />)
    const [hoy, ligera, moderada, fuerte] = filas()

    expect(within(hoy).getByRole('img', { name: 'Día seco' })).toBeTruthy()
    expect(within(hoy).getByText('Hoy')).toBeTruthy()
    expect(within(hoy).getByText('0.0 mm')).toBeTruthy()
    expect(within(hoy).getByText('5% máx. · Seco')).toBeTruthy()

    expect(within(ligera).getByRole('img', { name: 'Lluvia ligera' })).toBeTruthy()
    expect(within(ligera).getByText('40% máx. · Con lluvia')).toBeTruthy()
    expect(within(moderada).getByRole('img', { name: 'Lluvia moderada' })).toBeTruthy()
    expect(within(fuerte).getByRole('img', { name: 'Lluvia fuerte' })).toBeTruthy()
    expect(within(fuerte).getByText('14 mm')).toBeTruthy()
  })
})
