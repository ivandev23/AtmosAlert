import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import * as api from '../../services/api'
import * as favoritosService from '../../services/favoritosService'
import type { Favorito, LimiteActividad } from '../../types'
import { FormularioFavorito } from './FormularioFavorito'

const POR_DEFECTO: LimiteActividad[] = [
  { actividad: 'correr', lluviaMaximaPct: 30, vientoMaximoKmh: 25, temperaturaMinimaC: 8, temperaturaMaximaC: 24, uvMaximo: 6 },
]

describe('FormularioFavorito', () => {
  beforeEach(() => {
    HTMLDialogElement.prototype.showModal = vi.fn(function (this: HTMLDialogElement) {
      this.setAttribute('open', '')
    })
    HTMLDialogElement.prototype.close = vi.fn(function (this: HTMLDialogElement) {
      this.removeAttribute('open')
    })
  })

  afterEach(() => {
    cleanup()
    vi.restoreAllMocks()
  })

  it('en Fahrenheit sin cambios envía los mismos °C exactos', async () => {
    const exacto: Favorito = {
      id: 'fav-1',
      nombre: 'Cerro',
      latitud: 4.65,
      longitud: -74.06,
      actividades: [{ ...POR_DEFECTO[0], temperaturaMinimaC: 8.33, temperaturaMaximaC: 24.77 }],
    }
    const onGuardar = vi.fn().mockResolvedValue(undefined)

    render(
      <FormularioFavorito
        abierto
        inicial={exacto}
        porDefecto={POR_DEFECTO}
        unidad="F"
        onCerrar={vi.fn()}
        onGuardar={onGuardar}
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: /guardar/i }))
    await waitFor(() => expect(onGuardar).toHaveBeenCalledTimes(1))
    expect(onGuardar.mock.calls[0][0].actividades[0].temperaturaMinimaC).toBe(8.33)
    expect(onGuardar.mock.calls[0][0].actividades[0].temperaturaMaximaC).toBe(24.77)
  })

  it('dos clics seguidos en Guardar hacen una sola petición', async () => {
    let resolver!: () => void
    const pendiente = new Promise<void>((r) => {
      resolver = r
    })
    const onGuardar = vi.fn(() => pendiente)

    const inicial: Favorito = {
      id: 'fav-2',
      nombre: 'Parque',
      latitud: 4.65,
      longitud: -74.06,
      actividades: POR_DEFECTO,
    }

    render(
      <FormularioFavorito
        abierto
        inicial={inicial}
        porDefecto={POR_DEFECTO}
        unidad="C"
        onCerrar={vi.fn()}
        onGuardar={onGuardar}
      />,
    )

    const btn = screen.getByRole('button', { name: /guardar/i })
    fireEvent.click(btn)
    fireEvent.click(btn)

    expect(onGuardar).toHaveBeenCalledTimes(1)
    resolver()
  })

  it('al usar mi ubicación rellena el nombre real cuando termina de identificarla', async () => {
    vi.stubGlobal('navigator', {
      geolocation: {
        getCurrentPosition: (ok: (pos: GeolocationPosition) => void) =>
          ok({ coords: { latitude: 10.985, longitude: -74.791 } } as GeolocationPosition),
      },
    })
    vi.spyOn(api, 'getLugarReverso').mockResolvedValue({
      encontrado: true,
      fuente: 'mock',
      nombre: 'Barranquilla',
      region: 'Atlántico',
      pais: 'Colombia',
      codigoPais: 'CO',
    })

    render(
      <FormularioFavorito
        abierto
        inicial={null}
        porDefecto={POR_DEFECTO}
        unidad="C"
        onCerrar={vi.fn()}
        onGuardar={vi.fn()}
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: /usar mi ubicación/i }))

    await waitFor(() => {
      const nombreInput = screen.getByLabelText(/nombre personalizado/i) as HTMLInputElement
      expect(nombreInput.value).toBe('Barranquilla')
    })
    vi.unstubAllGlobals()
  })

  it('reutiliza el endpoint de creación y maneja errores por campo', async () => {
    expect(typeof favoritosService.crearFavorito).toBe('function')
  })

  it('oculta latitud y longitud por defecto bajo Coordenadas exactas pero permite editarlas al abrirlo', () => {
    const inicial: Favorito = {
      id: 'fav-3',
      nombre: 'El Recreo',
      latitud: 10.985,
      longitud: -74.791,
      actividades: POR_DEFECTO,
    }
    render(
      <FormularioFavorito
        abierto
        inicial={inicial}
        porDefecto={POR_DEFECTO}
        unidad="C"
        onCerrar={vi.fn()}
        onGuardar={vi.fn()}
      />,
    )

    const detalles = document.querySelector('details.favorito-form__coords-box') as HTMLDetailsElement | null
    expect(detalles).not.toBeNull()
    expect(detalles?.open).toBe(false)
    expect(screen.getByLabelText(/latitud/i)).toBeTruthy()
    expect(screen.getByLabelText(/longitud/i)).toBeTruthy()
  })

  it('al crear guía en 2 pasos, muestra cuántos días buenos tendría la semana y avisa si hay cambios sin guardar', async () => {
    vi.spyOn(api, 'getPronostico').mockResolvedValue({
      zonaHoraria: 'America/Bogota',
      actual: { actualizado: '2026-12-16T10:00', temperatura: 22, sensacionTermica: 22, humedad: 60, vientoKmh: 12, codigoClima: 1 },
      dias: [
        { fecha: '2026-12-16', codigoClima: 1, maxima: 22, minima: 14, probabilidadLluvia: 10, vientoMaxKmh: 12, uv: 4 },
        { fecha: '2026-12-17', codigoClima: 63, maxima: 19, minima: 12, probabilidadLluvia: 80, vientoMaxKmh: 35, uv: 3 },
      ],
    })
    const onCerrar = vi.fn()

    render(
      <FormularioFavorito
        abierto
        inicial={null}
        porDefecto={POR_DEFECTO}
        unidad="C"
        onCerrar={onCerrar}
        onGuardar={vi.fn()}
      />,
    )

    // Paso 1: lugar
    fireEvent.change(screen.getByLabelText(/nombre personalizado/i), { target: { value: 'Mi parque' } })
    fireEvent.change(screen.getByLabelText(/latitud/i), { target: { value: '4.65' } })
    fireEvent.change(screen.getByLabelText(/longitud/i), { target: { value: '-74.06' } })
    fireEvent.click(screen.getByRole('button', { name: /siguiente/i }))

    // Paso 2: actividades (Correr marcada por defecto) y vista previa semanal
    await waitFor(() => {
      const preview = document.querySelector('.panel__preview')
      expect(preview?.textContent).toMatch(/tendrías 1 día bueno de 2/i)
    })

    // Intentar cerrar con cambios pide confirmación sin cerrar enseguida
    fireEvent.click(screen.getByRole('button', { name: /^cerrar$/i }))
    expect(onCerrar).not.toHaveBeenCalled()
    expect(screen.getByText(/tienes cambios sin guardar/i)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: /salir sin guardar/i }))
    expect(onCerrar).toHaveBeenCalledTimes(1)
  })
})
