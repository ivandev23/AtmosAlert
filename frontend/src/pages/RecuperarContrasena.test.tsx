import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import * as authService from '../services/authService'
import { ApiError } from '../services/api'
import Login from './Login'
import RecuperarContrasena from './RecuperarContrasena'

vi.mock('../hooks/useAuth', () => ({
  useAuth: () => ({
    iniciarSesion: vi.fn(),
    aviso: null,
    limpiarAviso: vi.fn(),
  }),
}))

beforeEach(() => {
  window.history.replaceState({}, '', '/login')
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe('RecuperarContrasena y enlace en Login', () => {
  it('en Login el enlace "¿Olvidaste tu contraseña?" navega a /recuperar-contrasena', () => {
    render(<Login />)

    fireEvent.click(screen.getByRole('link', { name: /Olvidaste tu contraseña/i }))

    expect(window.location.pathname).toBe('/recuperar-contrasena')
  })

  it('valida el correo, solicita el código y luego restablece la contraseña', async () => {
    const spySolicitar = vi
      .spyOn(authService, 'solicitarRecuperacion')
      .mockResolvedValue({ mensaje: 'Si el correo está registrado, recibirás un código de recuperación.' })
    const spyRestablecer = vi
      .spyOn(authService, 'restablecerContrasena')
      .mockResolvedValue({ mensaje: 'Tu contraseña se restableció correctamente.' })

    render(<RecuperarContrasena />)

    // Correo inválido muestra error en campo sin llamar API
    fireEvent.change(screen.getByLabelText(/Correo electrónico/i), { target: { value: 'invalido' } })
    fireEvent.click(screen.getByRole('button', { name: /Enviar código/i }))
    expect(screen.getByText(/Escribe un correo válido/i)).not.toBeNull()
    expect(spySolicitar).not.toHaveBeenCalled()

    // Envío correcto pasa al paso 2
    fireEvent.change(screen.getByLabelText(/Correo electrónico/i), { target: { value: '  ana@correo.com  ' } })
    fireEvent.click(screen.getByRole('button', { name: /Enviar código/i }))

    await waitFor(() => {
      expect(spySolicitar).toHaveBeenCalledWith('ana@correo.com')
    })

    expect(await screen.findByLabelText(/Código de 6 dígitos/i)).not.toBeNull()

    // Contraseñas distintas muestra validación local
    fireEvent.change(screen.getByLabelText(/Código de 6 dígitos/i), { target: { value: '123456' } })
    fireEvent.change(screen.getByLabelText(/^Nueva contraseña$/i), { target: { value: 'clave-nueva-1' } })
    fireEvent.change(screen.getByLabelText(/Confirmar contraseña/i), { target: { value: 'otra-clave-2' } })
    fireEvent.click(screen.getByRole('button', { name: /Cambiar contraseña/i }))

    expect(screen.getByText(/Las contraseñas no coinciden/i)).not.toBeNull()
    expect(spyRestablecer).not.toHaveBeenCalled()

    // Envío válido llama reset-password y muestra estado completado
    fireEvent.change(screen.getByLabelText(/Confirmar contraseña/i), { target: { value: 'clave-nueva-1' } })
    fireEvent.click(screen.getByRole('button', { name: /Cambiar contraseña/i }))

    await waitFor(() => {
      expect(spyRestablecer).toHaveBeenCalledWith('ana@correo.com', '123456', 'clave-nueva-1')
    })

    expect(await screen.findByText(/Tu contraseña se restableció correctamente/i)).not.toBeNull()
    fireEvent.click(screen.getByRole('link', { name: /Ir a iniciar sesión/i }))
    expect(window.location.pathname).toBe('/login')
  })

  it('muestra el error del backend cuando el código expiró o superó intentos (400/429)', async () => {
    vi.spyOn(authService, 'solicitarRecuperacion').mockResolvedValue({
      mensaje: 'Si el correo está registrado, recibirás un código de recuperación.',
    })
    vi.spyOn(authService, 'restablecerContrasena').mockRejectedValue(
      new ApiError('El código de recuperación es inválido o ha expirado.', 400),
    )

    render(<RecuperarContrasena />)

    fireEvent.change(screen.getByLabelText(/Correo electrónico/i), { target: { value: 'ana@correo.com' } })
    fireEvent.click(screen.getByRole('button', { name: /Enviar código/i }))

    fireEvent.change(await screen.findByLabelText(/Código de 6 dígitos/i), { target: { value: '999999' } })
    fireEvent.change(screen.getByLabelText(/^Nueva contraseña$/i), { target: { value: 'clave-nueva-1' } })
    fireEvent.change(screen.getByLabelText(/Confirmar contraseña/i), { target: { value: 'clave-nueva-1' } })
    fireEvent.click(screen.getByRole('button', { name: /Cambiar contraseña/i }))

    expect(await screen.findByRole('alert')).not.toBeNull()
    expect(screen.getByText(/El código de recuperación es inválido o ha expirado/i)).not.toBeNull()
  })
})
