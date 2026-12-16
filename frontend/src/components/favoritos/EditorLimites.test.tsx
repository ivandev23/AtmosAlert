import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import type { LimiteActividad } from '../../types'
import { EditorLimites } from './EditorLimites'

const POR_DEFECTO: LimiteActividad[] = [
  { actividad: 'correr', lluviaMaximaPct: 30, vientoMaximoKmh: 25, temperaturaMinimaC: 8, temperaturaMaximaC: 24, uvMaximo: 6 },
  { actividad: 'picnic', lluviaMaximaPct: 15, vientoMaximoKmh: 20, temperaturaMinimaC: 16, temperaturaMaximaC: 30, uvMaximo: 7 },
]

describe('EditorLimites', () => {
  afterEach(() => cleanup())

  it('marcar una actividad carga sus valores por defecto y Restablecer valores los recupera', () => {
    const onCambio = vi.fn()
    const { rerender } = render(
      <EditorLimites valor={[]} porDefecto={POR_DEFECTO} unidad="C" errores={{}} onCambio={onCambio} />,
    )

    fireEvent.click(screen.getByLabelText('Correr'))
    expect(onCambio).toHaveBeenCalledWith([POR_DEFECTO[0]])

    const modificado: LimiteActividad[] = [{ ...POR_DEFECTO[0], vientoMaximoKmh: 12 }]
    rerender(
      <EditorLimites valor={modificado} porDefecto={POR_DEFECTO} unidad="C" errores={{}} onCambio={onCambio} />,
    )

    fireEvent.click(screen.getByRole('button', { name: /restablecer valores/i }))
    expect(onCambio).toHaveBeenLastCalledWith([POR_DEFECTO[0]])
  })

  it('en Fahrenheit solo convierte a °C el campo que el usuario modifica', () => {
    const exacto: LimiteActividad = {
      actividad: 'correr',
      lluviaMaximaPct: 30,
      vientoMaximoKmh: 25,
      temperaturaMinimaC: 8.33,
      temperaturaMaximaC: 24.77,
      uvMaximo: 6,
    }
    const onCambio = vi.fn()
    render(
      <EditorLimites valor={[exacto]} porDefecto={POR_DEFECTO} unidad="F" errores={{}} onCambio={onCambio} />,
    )

    // Modificar lluvia NO toca las temperaturas exactas en °C
    const lluviaInput = screen.getByLabelText(/lluvia máxima/i)
    fireEvent.change(lluviaInput, { target: { value: '20' } })
    expect(onCambio).toHaveBeenLastCalledWith([
      { ...exacto, lluviaMaximaPct: 20 },
    ])

    // Modificar solo temperatura mínima a 50 °F (= 10 °C) deja temperaturaMaximaC intacta
    const minInput = screen.getByLabelText(/temperatura mínima/i)
    fireEvent.change(minInput, { target: { value: '50' } })
    const ultimo = onCambio.mock.calls.at(-1)?.[0]?.[0] as LimiteActividad
    expect(ultimo.temperaturaMinimaC).toBeCloseTo(10, 5)
    expect(ultimo.temperaturaMaximaC).toBe(24.77)
  })

  it('ofrece estilos rápidos (Exigente / Estándar / Flexible) y resumen claro en español', () => {
    const onCambio = vi.fn()
    render(
      <EditorLimites valor={[POR_DEFECTO[0]]} porDefecto={POR_DEFECTO} unidad="C" errores={{}} onCambio={onCambio} />,
    )

    expect(screen.getByText(/Te avisaremos si llueve más de 30%/i)).not.toBeNull()

    fireEvent.click(screen.getByRole('button', { name: /Flexible/i }))
    const flexible = onCambio.mock.calls.at(-1)?.[0]?.[0] as LimiteActividad
    expect(flexible.lluviaMaximaPct).toBeGreaterThan(POR_DEFECTO[0].lluviaMaximaPct)
    expect(flexible.vientoMaximoKmh).toBeGreaterThan(POR_DEFECTO[0].vientoMaximoKmh)

    fireEvent.click(screen.getByRole('button', { name: /Exigente/i }))
    const exigente = onCambio.mock.calls.at(-1)?.[0]?.[0] as LimiteActividad
    expect(exigente.lluviaMaximaPct).toBeLessThan(POR_DEFECTO[0].lluviaMaximaPct)
    expect(exigente.vientoMaximoKmh).toBeLessThan(POR_DEFECTO[0].vientoMaximoKmh)
  })

  it('marca el estilo activo con aria-pressed y permite cambiar entre actividades activas sin apilar todo', () => {
    render(
      <EditorLimites valor={POR_DEFECTO} porDefecto={POR_DEFECTO} unidad="C" errores={{}} onCambio={vi.fn()} />,
    )

    // Estándar coincide con POR_DEFECTO[0] (Correr)
    expect(screen.getByRole('button', { name: /Estándar/i }).getAttribute('aria-pressed')).toBe('true')
    // Solo muestra un editor de límites a la vez (Correr primero)
    expect(screen.getAllByLabelText(/lluvia máxima/i)).toHaveLength(1)
    expect(screen.getByText(/Te avisaremos si llueve más de 30%/i)).toBeTruthy()

    // Cambiar a la pestaña de Picnic muestra los valores de Picnic (15% lluvia)
    fireEvent.click(screen.getByRole('tab', { name: /Picnic/i }))
    expect(screen.getByText(/Te avisaremos si llueve más de 15%/i)).toBeTruthy()
  })
})
