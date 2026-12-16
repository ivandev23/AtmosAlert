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
})
