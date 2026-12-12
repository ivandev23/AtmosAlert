import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from './api'
import { EVENTO_SESION_EXPIRADA, request, requestBlob } from './http'
import { borrarSesion, guardarSesion } from './sesion'

describe('http', () => {
  const fetchMock = vi.fn()

  beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock)
    borrarSesion()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
    borrarSesion()
  })

  it('envía FormData sin fijar Content-Type', async () => {
    fetchMock.mockResolvedValue(new Response(JSON.stringify({ ok: true }), { status: 200 }))
    const fd = new FormData()
    fd.append('foto', new Blob(['x']), 'a.webp')

    await request('/api/perfil/foto', { method: 'POST', body: fd })

    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(init.body).toBe(fd)
    expect((init.headers as Record<string, string>)['Content-Type']).toBeUndefined()
  })

  it('rellena ApiError.campos desde errores de validación del servidor', async () => {
    fetchMock.mockResolvedValue(
      new Response(
        JSON.stringify({
          errors: { email: ['Escribe un correo válido.'] },
        }),
        { status: 400 },
      ),
    )

    let capturado: unknown
    try {
      await request('/api/perfil', { method: 'PUT', body: {} })
    } catch (e) {
      capturado = e
    }

    expect(capturado).toBeInstanceOf(ApiError)
    expect((capturado as ApiError).campos).toEqual({ email: ['Escribe un correo válido.'] })
  })

  it('requestBlob envía token y devuelve Blob o dispara evento al recibir 401', async () => {
    guardarSesion(
      {
        token: 'tok-1',
        expiraEn: new Date(Date.now() + 60_000).toISOString(),
        usuario: { id: '1', email: 'a@b.co', creadoEn: '2026-12-01T00:00:00Z' },
      },
      false,
    )

    fetchMock.mockResolvedValueOnce(new Response(new Uint8Array([1, 2, 3, 4]), { status: 200 }))

    const blob = await requestBlob('/api/perfil/foto')
    expect(blob.size).toBe(4)
    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer tok-1')

    const escuchado = vi.fn()
    window.addEventListener(EVENTO_SESION_EXPIRADA, escuchado)
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 401 }))

    await expect(requestBlob('/api/perfil/foto')).rejects.toBeInstanceOf(ApiError)
    expect(escuchado).toHaveBeenCalledTimes(1)
    window.removeEventListener(EVENTO_SESION_EXPIRADA, escuchado)
  })
})
