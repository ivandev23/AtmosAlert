import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import type { Pronostico } from '../../types'
import { TemperatureChart } from './TemperatureChart'

vi.mock('../ui/Reveal', () => ({
  Reveal: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}))

afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

describe('TemperatureChart', () => {
  it('mantiene las dos líneas, destaca hoy y añade un resumen accesible', () => {
    globalThis.IntersectionObserver = class {
      observe() {}
      unobserve() {}
      disconnect() {}
    } as unknown as typeof IntersectionObserver

    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-17T16:00:00Z'))

    const datos: Pronostico = {
      zonaHoraria: 'America/Bogota',
      actual: {
        actualizado: '2026-12-17T11:00',
        temperatura: 20,
        sensacionTermica: 20,
        humedad: 50,
        vientoKmh: 10,
        codigoClima: 0,
      },
      dias: Array.from({ length: 7 }, (_, i) => ({
        fecha: `2026-12-${String(17 + i).padStart(2, '0')}`,
        codigoClima: 0,
        maxima: 25 + i,
        minima: 15 + i,
        probabilidadLluvia: 0,
        vientoMaxKmh: 12,
        uv: 5,
      })),
    }

    const { container } = render(
      <TemperatureChart
        pronostico={{ status: 'ready', data: datos }}
        onRetry={vi.fn()}
      />,
    )

    expect(container.querySelectorAll('.chart__line')).toHaveLength(2)
    expect(container.querySelectorAll('.chart__range-band')).toHaveLength(1)
    expect(container.querySelectorAll('.chart__day--hoy')).toHaveLength(1)
    expect(screen.getByText('Hoy')).toBeTruthy()
    expect(screen.getByText('Rango semanal')).toBeTruthy()
    expect(screen.getByText('15° – 31°C')).toBeTruthy()
    expect(screen.getByText('Mayor diferencia diaria')).toBeTruthy()
    expect(screen.getByRole('table', { name: 'Temperaturas por día' })).toBeTruthy()

    const puntoMaximo = container.querySelector('.chart__dot--max')
    expect(puntoMaximo).not.toBeNull()
    fireEvent.mouseEnter(puntoMaximo!)
    expect(screen.getByRole('tooltip').textContent).toContain('Máxima · Hoy')
    expect(screen.getByRole('tooltip').textContent).toContain('25 °C')

    fireEvent.mouseLeave(puntoMaximo!)
    expect(screen.queryByRole('tooltip')).toBeNull()
  })
})
