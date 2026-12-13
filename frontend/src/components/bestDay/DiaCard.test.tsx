import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import type { ActividadId, DiaEvaluado } from '../../types'
import { DiaCard } from './DiaCard'

beforeAll(() => {
  // jsdom no trae matchMedia (lo usa motion para prefers-reduced-motion)
  window.matchMedia ??= ((query: string) => ({
    matches: false, media: query, onchange: null,
    addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, dispatchEvent: () => false,
  })) as typeof window.matchMedia
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

const diaBase: DiaEvaluado = {
  fecha: '2026-12-10',
  puntaje: 100,
  recomendacion: 'conviene',
  etiqueta: 'Conviene',
  hayAlerta: false,
  motivo: 'Todas las condiciones están dentro de lo ideal para la actividad.',
  codigoClima: 0,
  probabilidadLluvia: 5,
  limiteLluvia: 30,
  temperaturaMin: 12,
  temperaturaMax: 21,
  limiteTemperaturaMin: 8,
  limiteTemperaturaMax: 24,
  detalle: { lluvia: 40, temperatura: 30, viento: 20, uv: 10 },
}

function pintar(cambios: Partial<DiaEvaluado>, actividad: ActividadId = 'correr') {
  return render(
    <ul>
      <DiaCard dia={{ ...diaBase, ...cambios }} actividad={actividad} indice={0} esMejor={false} />
    </ul>,
  )
}

const checkOptimo = () => screen.queryByRole('img', { name: /condiciones óptimas/i })

describe('DiaCard · indicador óptimo y tooltip adaptado por categoría', () => {
  it('condiciones óptimas (100) muestra el chulo minimalista al cargar y no el tooltip hasta hacer hover', () => {
    const { container } = pintar({})
    expect(checkOptimo()).not.toBeNull()
    expect(container.querySelector('.tip__burbuja')).toBeNull()

    fireEvent.pointerEnter(screen.getByRole('article'), { pointerType: 'mouse' })
    expect(container.querySelector('.tip__burbuja .ilu__foto')).not.toBeNull()
    expect(screen.getByText(/12 °C – 21 °C · Día despejado/)).not.toBeNull()
  })

  it('día frío en Correr deja limpia la tarjeta y muestra recomendación para correr', () => {
    vi.useFakeTimers()
    const { container } = pintar({
      puntaje: 79,
      temperaturaMin: 1,
      temperaturaMax: 12,
      limiteTemperaturaMin: 8,
      motivo: 'Mínima de 1 °C (ideal desde 8 °C).',
    })
    expect(checkOptimo()).toBeNull()

    fireEvent.pointerEnter(screen.getByRole('article'), { pointerType: 'mouse' })
    act(() => {
      vi.advanceTimersByTime(50)
    })
    expect(container.querySelector('.tip__burbuja .ilu__foto')).not.toBeNull()
    expect(screen.getByText(/1 °C – 12 °C · Hace frío, sal abrigado/)).not.toBeNull()
    expect(screen.getByText(/capas térmicas ligeras y guantes/i)).not.toBeNull()
  })

  it('día caluroso en Correr muestra foto de calor y recomendación específica', () => {
    const { container } = pintar({
      puntaje: 71,
      codigoClima: 2,
      temperaturaMin: 26.9,
      temperaturaMax: 32.9,
      limiteTemperaturaMax: 24,
      motivo: 'Máxima de 32.9 °C (ideal hasta 24 °C).',
    })
    expect(checkOptimo()).toBeNull()

    fireEvent.pointerEnter(screen.getByRole('article'), { pointerType: 'mouse' })
    expect(container.querySelector('.tip__burbuja .ilu__foto')).not.toBeNull()
    expect(screen.getByText(/26\.9 °C – 32\.9 °C · Calor intenso/)).not.toBeNull()
    expect(screen.getByText(/Corre temprano o al atardecer/i)).not.toBeNull()
  })

  it('lluvia en Moto recomienda traje impermeable y no paraguas', () => {
    const { container } = pintar(
      {
        puntaje: 60,
        recomendacion: 'con_precaucion',
        etiqueta: 'Con precaución',
        probabilidadLluvia: 100,
        limiteLluvia: 20,
        codigoClima: 61,
      },
      'moto',
    )
    fireEvent.pointerEnter(screen.getByRole('button', { name: /Con precaución/ }), { pointerType: 'mouse' })
    expect(container.querySelector('.tip__burbuja .ilu__foto')).not.toBeNull()
    expect(screen.getByText(/Usa traje impermeable completo/i)).not.toBeNull()
  })

  it('sin precaución climática muestra la foto de la categoría (picnic/moto) con grados y recomendación', () => {
    const { container } = pintar({ puntaje: 85, codigoClima: 3 }, 'picnic')
    fireEvent.pointerEnter(screen.getByRole('article'), { pointerType: 'mouse' })
    const fotoPicnic = container.querySelector('.tip__burbuja .ilu__foto') as HTMLImageElement | null
    expect(fotoPicnic).not.toBeNull()
    expect(fotoPicnic?.dataset.estado).toBe('picnic')
    expect(screen.getByText(/hacer picnic/i)).not.toBeNull()
    cleanup()

    const moto = pintar({ puntaje: 90, codigoClima: 2 }, 'moto')
    fireEvent.pointerEnter(screen.getByRole('article'), { pointerType: 'mouse' })
    const fotoMoto = moto.container.querySelector('.tip__burbuja .ilu__foto') as HTMLImageElement | null
    expect(fotoMoto).not.toBeNull()
    expect(fotoMoto?.dataset.estado).toBe('moto')
    expect(screen.getByText(/andar en moto/i)).not.toBeNull()
  })

  it('no entra en bucle infinito aunque el tooltip no quepa ni arriba ni abajo del viewport', () => {
    const originalRect = HTMLElement.prototype.getBoundingClientRect
    HTMLElement.prototype.getBoundingClientRect = function () {
      if (this.classList.contains('tip__burbuja')) {
        return new DOMRect(900, -40, 300, 900)
      }
      return new DOMRect(0, 0, 400, 300)
    }
    try {
      const { container } = pintar({})
      fireEvent.pointerEnter(screen.getByRole('article'), { pointerType: 'mouse' })
      expect(container.querySelector('.tip__burbuja')).not.toBeNull()
    } finally {
      HTMLElement.prototype.getBoundingClientRect = originalRect
    }
  })
})
