import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import * as api from '../../services/api'
import { CIUDADES } from '../../lib/cities'
import { BuscadorLugares } from './BuscadorLugares'

const LUGAR_MEDELLIN = {
  nombre: 'Medellín',
  region: 'Antioquia',
  pais: 'Colombia',
  codigoPais: 'CO',
  latitud: 6.244,
  longitud: -75.581,
  zonaHoraria: 'America/Bogota',
}

const LUGAR_CALI = {
  nombre: 'Cali',
  region: 'Valle del Cauca',
  pais: 'Colombia',
  codigoPais: 'CO',
  latitud: 3.451,
  longitud: -76.532,
  zonaHoraria: 'America/Bogota',
}

describe('BuscadorLugares', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  afterEach(() => {
    cleanup()
    vi.restoreAllMocks()
  })

  it('al hacer clic en Buscar inmediatamente tras escribir, busca sin esperar el debounce y selecciona el primer resultado', async () => {
    vi.spyOn(api, 'buscarLugares').mockResolvedValue({
      fuente: 'mock',
      lugares: [LUGAR_MEDELLIN, LUGAR_CALI],
    })
    const onSelect = vi.fn()

    render(<BuscadorLugares ubicacion={CIUDADES[0]} onSelect={onSelect} variante="header" />)

    const input = screen.getByRole('combobox')
    fireEvent.change(input, { target: { value: 'Medellín' } })
    fireEvent.click(screen.getByRole('button', { name: 'Buscar' }))

    await waitFor(() => expect(onSelect).toHaveBeenCalledTimes(1))
    expect(onSelect.mock.calls[0][0]).toMatchObject({
      nombre: 'Medellín',
      lat: 6.244,
      lon: -75.581,
    })
  })

  it('al pulsar Enter inmediatamente tras escribir, busca sin esperar el debounce y selecciona el primer resultado', async () => {
    vi.spyOn(api, 'buscarLugares').mockResolvedValue({
      fuente: 'mock',
      lugares: [LUGAR_CALI],
    })
    const onSelect = vi.fn()

    render(<BuscadorLugares ubicacion={CIUDADES[0]} onSelect={onSelect} variante="header" />)

    const input = screen.getByRole('combobox')
    fireEvent.change(input, { target: { value: 'Cali' } })
    fireEvent.keyDown(input, { key: 'Enter' })

    await waitFor(() => expect(onSelect).toHaveBeenCalledTimes(1))
    expect(onSelect.mock.calls[0][0]).toMatchObject({
      nombre: 'Cali',
      lat: 3.451,
      lon: -76.532,
    })
  })

  it('con resultados cargados y el panel cerrado, pulsar Enter selecciona el primer resultado', async () => {
    vi.spyOn(api, 'buscarLugares').mockResolvedValue({
      fuente: 'mock',
      lugares: [LUGAR_MEDELLIN, LUGAR_CALI],
    })
    const onSelect = vi.fn()

    render(<BuscadorLugares ubicacion={CIUDADES[0]} onSelect={onSelect} variante="header" />)

    const input = screen.getByRole('combobox')
    fireEvent.change(input, { target: { value: 'Colombia' } })

    const opcionCali = await screen.findByRole('option', { name: /cali/i })
    expect(opcionCali).toBeTruthy()

    fireEvent.keyDown(input, { key: 'Escape' })
    fireEvent.keyDown(input, { key: 'Enter' })

    expect(onSelect).toHaveBeenCalledTimes(1)
    expect(onSelect.mock.calls[0][0]).toMatchObject({ nombre: 'Medellín' })
  })

  it('al pulsar Escape cancela el envío pendiente y no selecciona aunque la búsqueda responda después', async () => {
    let resolver!: (v: Awaited<ReturnType<typeof api.buscarLugares>>) => void
    vi.spyOn(api, 'buscarLugares').mockImplementation(
      () => new Promise((r) => { resolver = r }),
    )
    const onSelect = vi.fn()

    render(<BuscadorLugares ubicacion={CIUDADES[0]} onSelect={onSelect} variante="header" />)

    const input = screen.getByRole('combobox')
    fireEvent.change(input, { target: { value: 'Medellín' } })
    fireEvent.keyDown(input, { key: 'Enter' })
    fireEvent.keyDown(input, { key: 'Escape' })

    resolver({ fuente: 'mock', lugares: [LUGAR_MEDELLIN] })
    await waitFor(() => expect(api.buscarLugares).toHaveBeenCalledTimes(1))
    expect(onSelect).not.toHaveBeenCalled()
  })

  it('dentro de un formulario no dispara onSubmit al pulsar Enter mientras busca un lugar', async () => {
    vi.spyOn(api, 'buscarLugares').mockResolvedValue({
      fuente: 'mock',
      lugares: [LUGAR_MEDELLIN],
    })
    const onSubmit = vi.fn((e: React.FormEvent) => e.preventDefault())
    const onSelect = vi.fn()

    render(
      <form onSubmit={onSubmit}>
        <BuscadorLugares ubicacion={CIUDADES[0]} onSelect={onSelect} />
      </form>,
    )

    const input = screen.getByRole('combobox')
    fireEvent.change(input, { target: { value: 'Medellín' } })
    fireEvent.keyDown(input, { key: 'Enter' })

    await waitFor(() => expect(onSelect).toHaveBeenCalledTimes(1))
    expect(onSubmit).not.toHaveBeenCalled()
  })
})
