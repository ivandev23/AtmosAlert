import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, render, screen, waitFor } from '@testing-library/react'
import { AuthProvider } from './AuthProvider'
import { useAuth } from '../hooks/useAuth'
import * as perfilService from '../services/perfilService'
import { borrarSesion, guardarSesion, leerSesion } from '../services/sesion'

function Probe() {
  const { usuario, actualizarUsuario } = useAuth()
  return (
    <div>
      <span data-testid="unidad">{usuario?.unidadTemperatura ?? 'none'}</span>
      <span data-testid="nombre">{usuario?.nombre ?? ''}</span>
      <button
        type="button"
        onClick={() =>
          usuario && actualizarUsuario({ ...usuario, nombre: 'Nuevo Nombre', unidadTemperatura: 'F' })
        }
      >
        Actualizar
      </button>
    </div>
  )
}

describe('AuthProvider', () => {
  afterEach(() => {
    cleanup()
    vi.restoreAllMocks()
    borrarSesion()
  })

  it('consulta obtenerPerfil al haber sesión y actualizarUsuario actualiza contexto y almacén', async () => {
    guardarSesion(
      {
        token: 'tok-abc',
        expiraEn: new Date(Date.now() + 60_000).toISOString(),
        usuario: { id: '1', email: 'ana@x.co', creadoEn: '2026-12-01T00:00:00Z' },
      },
      true,
    )

    vi.spyOn(perfilService, 'obtenerPerfil').mockResolvedValue({
      id: '1',
      email: 'ana@x.co',
      creadoEn: '2026-12-01T00:00:00Z',
      nombre: 'Ana María',
      unidadTemperatura: 'C',
      fotoVersion: null,
    })

    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>,
    )

    await waitFor(() => expect(screen.getByTestId('nombre').textContent).toBe('Ana María'))
    expect(perfilService.obtenerPerfil).toHaveBeenCalledTimes(1)

    await act(async () => {
      screen.getByText('Actualizar').click()
    })

    expect(screen.getByTestId('nombre').textContent).toBe('Nuevo Nombre')
    expect(screen.getByTestId('unidad').textContent).toBe('F')
    expect(leerSesion()?.usuario.nombre).toBe('Nuevo Nombre')
    expect(window.localStorage.getItem('atmosalert.sesion')).not.toBeNull()
  })
})
