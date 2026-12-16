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

    fireEvent.click(screen.getByRole('button', { name: /volver a los valores por defecto/i }))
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
    const lluviaSlider = screen.getByRole('slider', { name: /¿Cuánta lluvia aceptas\?/i })
    fireEvent.change(lluviaSlider, { target: { value: '20' } })
    expect(onCambio).toHaveBeenLastCalledWith([
      { ...exacto, lluviaMaximaPct: 20 },
    ])

    // Modificar solo frío mínimo a 50 °F (= 10 °C) deja temperaturaMaximaC intacta
    const minSlider = screen.getByRole('slider', { name: /Frío mínimo/i })
    fireEvent.change(minSlider, { target: { value: '50' } })
    const ultimo = onCambio.mock.calls.at(-1)?.[0]?.[0] as LimiteActividad
    expect(ultimo.temperaturaMinimaC).toBeCloseTo(10, 5)
    expect(ultimo.temperaturaMaximaC).toBe(24.77)
  })

  it('ofrece tarjetas Exigente / Equilibrado / Flexible, frase en vivo y pliega Ajustar a mi gusto si coincide con un estilo', () => {
    const onCambio = vi.fn()
    render(
      <EditorLimites valor={[POR_DEFECTO[0]]} porDefecto={POR_DEFECTO} unidad="C" errores={{}} onCambio={onCambio} />,
    )

    expect(
      screen.getByText(/Te marcaremos como buen día para correr cuando haga entre 8 °C y 24 °C/i),
    ).not.toBeNull()

    const ajuste = document.querySelector('details.ajuste') as HTMLDetailsElement | null
    expect(ajuste).not.toBeNull()
    expect(ajuste?.open).toBe(false)

    const equilibrado = screen.getByRole('radio', { name: /Equilibrado/i }) as HTMLInputElement
    expect(equilibrado.checked).toBe(true)

    fireEvent.click(screen.getByRole('radio', { name: /Flexible/i }))
    const flexible = onCambio.mock.calls.at(-1)?.[0]?.[0] as LimiteActividad
    expect(flexible.lluviaMaximaPct).toBeGreaterThan(POR_DEFECTO[0].lluviaMaximaPct)
    expect(flexible.vientoMaximoKmh).toBeGreaterThan(POR_DEFECTO[0].vientoMaximoKmh)

    fireEvent.click(screen.getByRole('radio', { name: /Exigente/i }))
    const exigente = onCambio.mock.calls.at(-1)?.[0]?.[0] as LimiteActividad
    expect(exigente.lluviaMaximaPct).toBeLessThan(POR_DEFECTO[0].lluviaMaximaPct)
    expect(exigente.vientoMaximoKmh).toBeLessThan(POR_DEFECTO[0].vientoMaximoKmh)
  })

  it('abre Ajustar a mi gusto automáticamente cuando los límites son personalizados y acota Frío mínimo < Calor máximo', () => {
    const personalizado: LimiteActividad = { ...POR_DEFECTO[0], vientoMaximoKmh: 15, temperaturaMinimaC: 22, temperaturaMaximaC: 24 }
    const onCambio = vi.fn()
    render(
      <EditorLimites valor={[personalizado]} porDefecto={POR_DEFECTO} unidad="C" errores={{}} onCambio={onCambio} />,
    )

    const ajuste = document.querySelector('details.ajuste') as HTMLDetailsElement | null
    expect(ajuste?.open).toBe(true)
    expect(screen.getByText(/personalizado/i)).toBeTruthy()

    // Pulsar "+" en Frío mínimo (22) cuando Calor máximo es 24 permite 23, y al estar en 23 lo mantiene debajo de 24
    fireEvent.click(screen.getByRole('button', { name: /Subir: Frío mínimo/i }))
    const subido = onCambio.mock.calls.at(-1)?.[0]?.[0] as LimiteActividad
    expect(subido.temperaturaMinimaC).toBe(23)

    const minSlider = screen.getByRole('slider', { name: /Frío mínimo/i })
    fireEvent.change(minSlider, { target: { value: '30' } })
    const acotado = onCambio.mock.calls.at(-1)?.[0]?.[0] as LimiteActividad
    expect(acotado.temperaturaMinimaC).toBe(23)
  })
})
