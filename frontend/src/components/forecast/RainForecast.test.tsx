import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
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

const ubicacion = { id: 'bog', nombre: 'Bogotá', lat: 4.6, lon: -74.1 } as Ubicacion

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

  describe('detalle al pasar el ratón o tocar', () => {
    beforeEach(() => vi.useFakeTimers())
    afterEach(() => {
      cleanup()
      // Vacía cualquier rAF pendiente antes de volver a relojes reales para no trabar el frameloop de Motion.
      act(() => { vi.advanceTimersByTime(50) })
      vi.useRealTimers()
    })

    function abrirConRaton(boton: HTMLElement) {
      fireEvent.pointerEnter(boton, { pointerType: 'mouse' })
      act(() => { vi.advanceTimersByTime(200) })
    }

    // Avanza frame a frame con relojes simulados para completar la salida de Motion sin cortar rAF.
    async function esperarSalida() {
      for (let i = 0; i < 40 && screen.queryByRole('dialog'); i += 1) {
        await act(async () => { await vi.advanceTimersByTimeAsync(20) })
      }
      expect(screen.queryByRole('dialog')).toBeNull()
    }

    it('al pasar el ratón abre el detalle del día sin mover la lista', () => {
      render(<RainForecast ubicacion={ubicacion} lluvia={{ status: 'ready', data: lluvia }} onRetry={() => {}} />)
      const boton = within(filas()[2]).getByRole('button')
      expect(screen.queryByRole('dialog')).toBeNull()

      abrirConRaton(boton)

      const detalle = screen.getByRole('dialog', { name: /miércoles, 16 de diciembre/i })
      expect(boton.getAttribute('aria-expanded')).toBe('true')
      // Va fuera de la lista para no empujar ni quedar recortado por ella.
      expect(screen.getByRole('list', { name: /resumen de lluvia/i }).contains(detalle)).toBe(false)
    })

    it('un paso rápido del ratón no abre nada', () => {
      render(<RainForecast ubicacion={ubicacion} lluvia={{ status: 'ready', data: lluvia }} onRetry={() => {}} />)
      const boton = within(filas()[1]).getByRole('button')
      fireEvent.pointerEnter(boton, { pointerType: 'mouse' })
      act(() => { vi.advanceTimersByTime(50) })
      fireEvent.pointerLeave(boton, { pointerType: 'mouse' })
      act(() => { vi.advanceTimersByTime(500) })
      expect(screen.queryByRole('dialog')).toBeNull()
    })

    it('se cierra al sacar el ratón y con Escape', async () => {
      render(<RainForecast ubicacion={ubicacion} lluvia={{ status: 'ready', data: lluvia }} onRetry={() => {}} />)
      const boton = within(filas()[1]).getByRole('button')

      abrirConRaton(boton)
      fireEvent.pointerLeave(boton, { pointerType: 'mouse' })
      act(() => { vi.advanceTimersByTime(200) })
      expect(boton.getAttribute('aria-expanded')).toBe('false')
      await esperarSalida()

      abrirConRaton(boton)
      expect(screen.getByRole('dialog')).toBeTruthy()
      fireEvent.keyDown(document, { key: 'Escape' })
      expect(boton.getAttribute('aria-expanded')).toBe('false')
      await esperarSalida()
    })

    it('al tocar se abre y al volver a tocar se cierra', async () => {
      render(<RainForecast ubicacion={ubicacion} lluvia={{ status: 'ready', data: lluvia }} onRetry={() => {}} />)
      const boton = within(filas()[0]).getByRole('button')

      fireEvent.pointerDown(boton, { pointerType: 'touch' })
      fireEvent.click(boton)
      expect(screen.getByRole('dialog')).toBeTruthy()

      fireEvent.pointerDown(boton, { pointerType: 'touch' })
      fireEvent.click(boton)
      expect(boton.getAttribute('aria-expanded')).toBe('false')
      await esperarSalida()
    })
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
