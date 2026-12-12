import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { ApiError } from '../../services/api'
import * as favoritosService from '../../services/favoritosService'
import type { Favorito, LimiteActividad } from '../../types'
import { VistaFavoritos } from './VistaFavoritos'

const DEFECTO: LimiteActividad[] = [
  { actividad: 'correr', lluviaMaximaPct: 30, vientoMaximoKmh: 25, temperaturaMinimaC: 8, temperaturaMaximaC: 24, uvMaximo: 6 },
]

const hacerFav = (i: number): Favorito => ({
  id: `id-${i}`,
  nombre: `Lugar ${i}`,
  latitud: 4.6 + i * 0.01,
  longitud: -74.0,
  actividades: DEFECTO,
})

describe('VistaFavoritos', () => {
  beforeEach(() => {
    vi.spyOn(favoritosService, 'getActividades').mockResolvedValue(DEFECTO)
    // jsdom no incluye showModal/close nativamente en HTMLDialogElement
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

  it('muestra invitación cuando la lista está vacía, contador "3 de 10" y desactiva Agregar al llegar a 10', async () => {
    const spy = vi.spyOn(favoritosService, 'listarFavoritos').mockResolvedValueOnce({ maximo: 10, favoritos: [] })
    render(<VistaFavoritos onVerMejorDia={vi.fn()} />)

    await waitFor(() => expect(screen.getByText(/todavía no tienes lugares favoritos/i)).toBeTruthy())
    expect(screen.getByText('0 de 10')).toBeTruthy()
    cleanup()

    spy.mockResolvedValueOnce({ maximo: 10, favoritos: [1, 2, 3].map(hacerFav) })
    render(<VistaFavoritos onVerMejorDia={vi.fn()} />)
    await waitFor(() => expect(screen.getByText('3 de 10')).toBeTruthy())
    expect((screen.getByRole('button', { name: /agregar/i }) as HTMLButtonElement).disabled).toBe(false)
    cleanup()

    spy.mockResolvedValueOnce({ maximo: 10, favoritos: Array.from({ length: 10 }, (_, i) => hacerFav(i + 1)) })
    render(<VistaFavoritos onVerMejorDia={vi.fn()} />)
    await waitFor(() => expect(screen.getByText('10 de 10')).toBeTruthy())
    expect((screen.getByRole('button', { name: /agregar/i }) as HTMLButtonElement).disabled).toBe(true)
    expect(screen.getByText(/llegaste al máximo de 10/i)).toBeTruthy()
  })

  it('el diálogo de borrado nombra el lugar, enfoca Cancelar, cierra con Escape y solo borra al confirmar', async () => {
    vi.spyOn(favoritosService, 'listarFavoritos').mockResolvedValue({ maximo: 10, favoritos: [hacerFav(1)] })
    const borrarSpy = vi.spyOn(favoritosService, 'borrarFavorito').mockResolvedValue(undefined)

    render(<VistaFavoritos onVerMejorDia={vi.fn()} />)
    await waitFor(() => expect(screen.getByText('Lugar 1')).toBeTruthy())

    fireEvent.click(screen.getByRole('button', { name: /eliminar lugar 1/i }))

    const dialogo = screen.getByRole('dialog')
    expect(dialogo.textContent).toContain('Lugar 1')
    const cancelar = screen.getByRole('button', { name: 'Cancelar' })
    expect(document.activeElement).toBe(cancelar)

    fireEvent.keyDown(dialogo, { key: 'Escape' })
    expect(borrarSpy).not.toHaveBeenCalled()
    expect(screen.queryByRole('dialog')).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: /eliminar lugar 1/i }))
    fireEvent.click(screen.getByRole('button', { name: /sí, eliminar/i }))
    await waitFor(() => expect(borrarSpy).toHaveBeenCalledWith('id-1'))
  })

  it('un 404 al borrar muestra "Este lugar ya no existe." y recarga la lista', async () => {
    const listarSpy = vi
      .spyOn(favoritosService, 'listarFavoritos')
      .mockResolvedValueOnce({ maximo: 10, favoritos: [hacerFav(1)] })
      .mockResolvedValueOnce({ maximo: 10, favoritos: [] })
    vi.spyOn(favoritosService, 'borrarFavorito').mockRejectedValue(new ApiError('No encontrado', 404))

    render(<VistaFavoritos onVerMejorDia={vi.fn()} />)
    await waitFor(() => expect(screen.getByText('Lugar 1')).toBeTruthy())

    fireEvent.click(screen.getByRole('button', { name: /eliminar lugar 1/i }))
    fireEvent.click(screen.getByRole('button', { name: /sí, eliminar/i }))

    await waitFor(() => expect(screen.getByText('Este lugar ya no existe.')).toBeTruthy())
    await waitFor(() => expect(listarSpy).toHaveBeenCalledTimes(2))
  })
})
