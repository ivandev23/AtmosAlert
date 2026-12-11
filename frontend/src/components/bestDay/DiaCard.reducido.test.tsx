import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import type { DiaEvaluado } from '../../types'
import { DiaCard } from './DiaCard'

// Archivo aparte: motion guarda en memoria la preferencia de movimiento la primera vez que la lee.
beforeAll(() => {
  window.matchMedia = ((query: string) => ({
    matches: query.includes('prefers-reduced-motion'), media: query, onchange: null,
    addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, dispatchEvent: () => false,
  })) as typeof window.matchMedia
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

const dia: DiaEvaluado = {
  fecha: '2026-12-10', puntaje: 55, recomendacion: 'con_precaucion', etiqueta: 'Con precaución',
  hayAlerta: false, motivo: 'Probabilidad de lluvia de 70% (límite 30%).',
  codigoClima: 61, probabilidadLluvia: 70, limiteLluvia: 30,
  temperaturaMin: 11, temperaturaMax: 18, limiteTemperaturaMin: 8,
  detalle: { lluvia: 10, temperatura: 30, viento: 20, uv: 10 },
}

describe('DiaCard con prefers-reduced-motion', () => {
  it('muestra la ilustración ya visible en el tooltip y sin quedar oculta esperando una animación', () => {
    vi.useFakeTimers()
    render(<ul><DiaCard dia={dia} indice={3} esMejor={false} /></ul>)

    const badge = screen.getByRole('button', { name: /Con precaución/ })
    fireEvent.pointerEnter(badge, { pointerType: 'mouse' })
    act(() => {
      vi.advanceTimersByTime(150)
    })

    const imagen = screen.getByRole('img', { name: /persona con paraguas/i })
    const contenedor = imagen.closest('.ilu') as HTMLElement
    expect(contenedor).not.toBeNull()
    expect(contenedor.style.opacity).not.toBe('0')

    expect(badge.closest('div')?.style.opacity).not.toBe('0')
  })
})
