import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import type { DiaEvaluado } from '../../types'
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
  puntaje: 90,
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
  detalle: { lluvia: 40, temperatura: 30, viento: 20, uv: 10 },
}

function pintarYHover(cambios: Partial<DiaEvaluado>) {
  vi.useFakeTimers()
  render(
    <ul>
      <DiaCard dia={{ ...diaBase, ...cambios }} indice={0} esMejor={false} />
    </ul>,
  )
  const badge = screen.getByRole('button', { name: new RegExp(cambios.etiqueta ?? diaBase.etiqueta) })
  fireEvent.pointerEnter(badge, { pointerType: 'mouse' })
  act(() => {
    vi.advanceTimersByTime(150)
  })
}

const paraguas = () => screen.queryByRole('img', { name: /persona con paraguas.*lluvia/i })
const gafas = () => screen.queryByRole('img', { name: /persona con gafas de sol/i })
const abrigo = () => screen.queryByRole('img', { name: /persona abrigada/i })

describe('DiaCard · tooltip e ilustración en el badge', () => {
  it('precaución por lluvia muestra la persona con paraguas al pasar por el badge', () => {
    pintarYHover({ recomendacion: 'con_precaucion', etiqueta: 'Con precaución', probabilidadLluvia: 70, codigoClima: 61 })
    expect(paraguas()).not.toBeNull()
    expect(gafas()).toBeNull()
    expect(abrigo()).toBeNull()
  })

  it('día frío en el que se puede salir muestra la imagen abrigada, grados en °C y aviso', () => {
    pintarYHover({
      temperaturaMin: 1.5,
      temperaturaMax: 15,
      limiteTemperaturaMin: 8,
      motivo: 'Mínima de 1.5 °C (ideal desde 8 °C).',
    })
    expect(abrigo()).not.toBeNull()
    expect(gafas()).toBeNull()
    expect(screen.getByText(/1\.5 °C – 15 °C · Hace frío, sal abrigado/)).not.toBeNull()
    expect(screen.getAllByText(/Mínima de 1\.5 °C/).length).toBeGreaterThanOrEqual(2)
  })

  it('día soleado y templado muestra la persona con gafas de sol y grados en °C', () => {
    pintarYHover({})
    expect(gafas()).not.toBeNull()
    expect(paraguas()).toBeNull()
    expect(abrigo()).toBeNull()
    expect(screen.getByText(/12 °C – 21 °C/)).not.toBeNull()
  })

  it('con lluvia y cielo despejado a la vez, gana la precaución (paraguas)', () => {
    pintarYHover({ probabilidadLluvia: 80, codigoClima: 0 })
    expect(paraguas()).not.toBeNull()
    expect(gafas()).toBeNull()
  })

  it('sin estado que ilustrar no muestra imagen en el tooltip pero sí grados y motivo', () => {
    pintarYHover({ codigoClima: 3 })
    expect(paraguas()).toBeNull()
    expect(gafas()).toBeNull()
    expect(abrigo()).toBeNull()
    expect(screen.getByText(/12 °C – 21 °C/)).not.toBeNull()
  })

  it('el badge conserva su texto y no muestra la ilustración antes del hover', () => {
    render(<ul><DiaCard dia={diaBase} indice={0} esMejor={false} /></ul>)
    expect(screen.getByText('Conviene')).not.toBeNull()
    expect(gafas()).toBeNull()
    expect(paraguas()).toBeNull()
    expect(abrigo()).toBeNull()
  })
})
