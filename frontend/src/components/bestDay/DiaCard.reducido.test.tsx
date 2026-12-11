import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import type { DiaEvaluado } from '../../types'
import { DiaCard } from './DiaCard'

// Archivo aparte: motion guarda en memoria la preferencia de movimiento la primera vez que la lee.
beforeAll(() => {
  window.matchMedia = ((query: string) => ({
    matches: query.includes('prefers-reduced-motion'), media: query, onchange: null,
    addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, dispatchEvent: () => false,
  })) as typeof window.matchMedia
})
afterEach(cleanup)

const diaOptimo: DiaEvaluado = {
  fecha: '2026-12-10', puntaje: 100, recomendacion: 'conviene', etiqueta: 'Conviene',
  hayAlerta: false, motivo: 'Todas las condiciones están dentro de lo ideal para la actividad.',
  codigoClima: 0, probabilidadLluvia: 5, limiteLluvia: 30,
  temperaturaMin: 12, temperaturaMax: 20, limiteTemperaturaMin: 8, limiteTemperaturaMax: 24,
  detalle: { lluvia: 40, temperatura: 30, viento: 20, uv: 10 },
}

describe('DiaCard con prefers-reduced-motion', () => {
  it('muestra el indicador óptimo y el badge ya visibles sin quedar ocultos esperando animación', () => {
    render(<ul><DiaCard dia={diaOptimo} actividad="correr" indice={3} esMejor={false} /></ul>)

    const optimo = screen.getByRole('img', { name: /condiciones óptimas/i })
    expect(optimo.style.opacity).not.toBe('0')

    const badge = screen.getByText('Conviene').closest('.badge') as HTMLElement
    expect(badge.style.opacity).not.toBe('0')
  })
})
