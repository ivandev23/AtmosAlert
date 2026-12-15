import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen, within } from '@testing-library/react'
import type { Pronostico, RespuestaLluvia, Ubicacion } from '../../types'
import { AuthContext, type AuthContextValue } from '../../context/authContext'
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

// Solo dos días con temperatura: los demás no deben romper nada.
const pronostico = {
  zonaHoraria: 'America/Bogota',
  actual: { actualizado: '2026-12-14T08:00', temperatura: 18, sensacionTermica: 18, humedad: 70, vientoKmh: 8, codigoClima: 3 },
  dias: [
    { fecha: '2026-12-14', codigoClima: 3, maxima: 21.2, minima: 12, probabilidadLluvia: 5, vientoMaxKmh: 10, uv: 5 },
    { fecha: '2026-12-15', codigoClima: 61, maxima: 18, minima: 9.4, probabilidadLluvia: 40, vientoMaxKmh: 12, uv: 3 },
  ],
} as Pronostico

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
    expect(hoy.textContent).toContain('5% máx. · Seco')

    expect(within(ligera).getByRole('img', { name: 'Lluvia ligera' })).toBeTruthy()
    expect(ligera.textContent).toContain('40% máx. · Con lluvia')
    expect(within(moderada).getByRole('img', { name: 'Lluvia moderada' })).toBeTruthy()
    expect(within(fuerte).getByRole('img', { name: 'Lluvia fuerte' })).toBeTruthy()
    expect(within(fuerte).getByText('14 mm')).toBeTruthy()
  })

  it('sin pronóstico del clima las tarjetas siguen saliendo, sin temperatura', () => {
    render(<RainForecast ubicacion={ubicacion} lluvia={{ status: 'ready', data: lluvia }} onRetry={() => {}} />)
    const [hoy] = filas()
    expect(hoy.querySelector('.lluvia__dia-temp')).toBeNull()
  })

  it('cada día muestra la máxima y la mínima de su fecha', () => {
    render(
      <RainForecast
        ubicacion={ubicacion}
        lluvia={{ status: 'ready', data: lluvia }}
        pronostico={{ status: 'ready', data: pronostico }}
        onRetry={() => {}}
      />,
    )
    const [hoy, ligera] = filas()
    expect(within(hoy).getByText('21°')).toBeTruthy()
    expect(within(hoy).getByText('12°')).toBeTruthy()
    expect(within(ligera).getByText('18°')).toBeTruthy()
    expect(within(ligera).getByText('9°')).toBeTruthy()
  })

  it('muestra la temperatura en °F si el usuario la prefiere', () => {
    const auth = { usuario: { unidadTemperatura: 'F' } } as AuthContextValue
    render(
      <AuthContext.Provider value={auth}>
        <RainForecast
          ubicacion={ubicacion}
          lluvia={{ status: 'ready', data: lluvia }}
          pronostico={{ status: 'ready', data: pronostico }}
          onRetry={() => {}}
        />
      </AuthContext.Provider>,
    )
    const [hoy] = filas()
    // 21 °C = 69.8 °F y 12 °C = 53.6 °F
    expect(within(hoy).getByText('70°')).toBeTruthy()
    expect(within(hoy).getByText('54°')).toBeTruthy()
  })
})
