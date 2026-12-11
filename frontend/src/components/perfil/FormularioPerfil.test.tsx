import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { AuthContext, type AuthContextValue } from '../../context/authContext'
import { ApiError } from '../../services/api'
import * as perfilService from '../../services/perfilService'
import { FormularioPerfil } from './FormularioPerfil'

function renderConAuth(overrides: Partial<AuthContextValue> = {}) {
  const actualizarUsuario = vi.fn()
  const valor: AuthContextValue = {
    usuario: {
      id: '1',
      email: 'ana@correo.com',
      creadoEn: '2026-12-01T00:00:00Z',
      nombre: 'Ana',
      unidadTemperatura: 'C',
      fotoVersion: null,
    },
    autenticada: true,
    aviso: null,
    limpiarAviso: vi.fn(),
    iniciarSesion: vi.fn(),
    registrar: vi.fn(),
    cerrarSesion: vi.fn(),
    actualizarUsuario,
    ...overrides,
  }
  render(
    <AuthContext value={valor}>
      <FormularioPerfil />
    </AuthContext>,
  )
  return { actualizarUsuario }
}

describe('FormularioPerfil', () => {
  afterEach(() => {
    cleanup()
    vi.restoreAllMocks()
  })

  it('solo pide contraseña actual si el correo cambia realmente', () => {
    renderConAuth()
    expect(screen.queryByLabelText(/contraseña actual/i)).toBeNull()

    const emailInput = screen.getByLabelText(/correo electrónico/i) as HTMLInputElement
    fireEvent.change(emailInput, { target: { value: ' ANA@correo.com ' } })
    expect(screen.queryByLabelText(/contraseña actual/i)).toBeNull()

    fireEvent.change(emailInput, { target: { value: 'nuevo@correo.com' } })
    expect(screen.getByLabelText(/contraseña actual/i)).toBeTruthy()
  })

  it('guarda cambios, muestra confirmación con role=status y llama a actualizarUsuario', async () => {
    const actualizado = {
      id: '1',
      email: 'ana@correo.com',
      creadoEn: '2026-12-01T00:00:00Z',
      nombre: 'Ana María',
      unidadTemperatura: 'F' as const,
      fotoVersion: null,
    }
    vi.spyOn(perfilService, 'guardarPerfil').mockResolvedValue(actualizado)

    const { actualizarUsuario } = renderConAuth()
    fireEvent.change(screen.getByLabelText(/nombre visible/i), { target: { value: 'Ana María' } })
    fireEvent.click(screen.getByLabelText(/fahrenheit/i))
    fireEvent.click(screen.getByRole('button', { name: /guardar cambios/i }))

    await waitFor(() => expect(screen.getByRole('status').textContent).toBe('Cambios guardados.'))
    expect(actualizarUsuario).toHaveBeenCalledWith(actualizado)
  })

  it('muestra errores de campos y 409 del correo junto al campo sin borrar lo escrito', async () => {
    vi.spyOn(perfilService, 'guardarPerfil')
      .mockRejectedValueOnce(
        new ApiError('Error', 400, {
          passwordActual: ['La contraseña actual no es correcta.'],
        }),
      )
      .mockRejectedValueOnce(new ApiError('Ese correo ya está en uso.', 409))

    renderConAuth()
    const nombreInput = screen.getByLabelText(/nombre visible/i) as HTMLInputElement
    const emailInput = screen.getByLabelText(/correo electrónico/i) as HTMLInputElement

    fireEvent.change(nombreInput, { target: { value: 'AnaEditada' } })
    fireEvent.change(emailInput, { target: { value: 'duplicado@correo.com' } })
    fireEvent.change(screen.getByLabelText(/contraseña actual/i), { target: { value: 'incorrecta' } })
    fireEvent.click(screen.getByRole('button', { name: /guardar cambios/i }))

    await waitFor(() => expect(screen.getByText('La contraseña actual no es correcta.')).toBeTruthy())
    expect(nombreInput.value).toBe('AnaEditada')
    expect(emailInput.value).toBe('duplicado@correo.com')

    fireEvent.click(screen.getByRole('button', { name: /guardar cambios/i }))
    await waitFor(() => expect(screen.getByText('Ese correo ya está en uso.')).toBeTruthy())
    expect(emailInput.value).toBe('duplicado@correo.com')
  })
})
