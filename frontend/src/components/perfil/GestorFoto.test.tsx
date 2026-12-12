import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { AuthContext, type AuthContextValue } from '../../context/authContext'
import * as perfilService from '../../services/perfilService'
import { GestorFoto } from './GestorFoto'

function renderFoto(fotoVersion: string | null = null) {
  const actualizarUsuario = vi.fn()
  const valor: AuthContextValue = {
    usuario: {
      id: '1',
      email: 'ana@correo.com',
      creadoEn: '2026-12-01T00:00:00Z',
      nombre: 'Ana',
      unidadTemperatura: 'C',
      fotoVersion,
    },
    autenticada: true,
    aviso: null,
    limpiarAviso: vi.fn(),
    iniciarSesion: vi.fn(),
    registrar: vi.fn(),
    cerrarSesion: vi.fn(),
    actualizarUsuario,
  }
  const { container } = render(
    <AuthContext value={valor}>
      <GestorFoto />
    </AuthContext>,
  )
  return { actualizarUsuario, container }
}

describe('GestorFoto', () => {
  afterEach(() => {
    cleanup()
    vi.restoreAllMocks()
  })

  it('rechaza GIF y archivos mayores a 2 MB sin llamar a la API', () => {
    const spy = vi.spyOn(perfilService, 'subirFoto')
    const { container } = renderFoto(null)
    const input = container.querySelector('input[type="file"]') as HTMLInputElement

    const gif = new File(['gif'], 'anim.gif', { type: 'image/gif' })
    fireEvent.change(input, { target: { files: [gif] } })
    expect(screen.getByRole('alert').textContent).toBe('Usa una imagen JPG, PNG o WebP.')
    expect(spy).not.toHaveBeenCalled()

    const grande = new File([new Uint8Array(2 * 1024 * 1024 + 1)], 'enorme.png', { type: 'image/png' })
    fireEvent.change(input, { target: { files: [grande] } })
    expect(screen.getByRole('alert').textContent).toBe('La foto no puede superar 2 MB.')
    expect(spy).not.toHaveBeenCalled()
  })

  it('solo muestra Eliminar foto cuando hay foto y la elimina llamando a la API', async () => {
    vi.spyOn(perfilService, 'descargarFoto').mockRejectedValue(new Error('no'))
    const eliminarSpy = vi.spyOn(perfilService, 'eliminarFoto').mockResolvedValue(undefined)

    renderFoto(null)
    expect(screen.queryByRole('button', { name: /eliminar foto/i })).toBeNull()
    cleanup()

    const { actualizarUsuario } = renderFoto('12345')
    const botonEliminar = screen.getByRole('button', { name: /eliminar foto/i })
    fireEvent.click(botonEliminar)

    await waitFor(() => expect(eliminarSpy).toHaveBeenCalledTimes(1))
    expect(actualizarUsuario).toHaveBeenCalledWith(expect.objectContaining({ fotoVersion: null }))
  })
})
