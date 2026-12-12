import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import { Avatar } from './Avatar'
import * as perfilService from '../../services/perfilService'

describe('Avatar', () => {
  const createUrl = vi.fn(() => 'blob:avatar-1')
  const revokeUrl = vi.fn()

  beforeEach(() => {
    vi.stubGlobal('URL', {
      ...URL,
      createObjectURL: createUrl,
      revokeObjectURL: revokeUrl,
    })
  })

  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
    createUrl.mockClear()
    revokeUrl.mockClear()
  })

  it('muestra las iniciales cuando el usuario no tiene foto', () => {
    render(
      <Avatar
        usuario={{ email: 'ana@x.co', nombre: 'Ana Ruiz', fotoVersion: null }}
        tamano={42}
      />,
    )

    expect(screen.getByText('AR')).toBeTruthy()
    expect(screen.queryByRole('img')).toBeNull()
  })

  it('muestra iniciales si la descarga de foto falla', async () => {
    vi.spyOn(perfilService, 'descargarFoto').mockRejectedValue(new Error('404'))

    render(
      <Avatar
        usuario={{ email: 'pepe@x.co', fotoVersion: '123' }}
        tamano={42}
      />,
    )

    await waitFor(() => expect(perfilService.descargarFoto).toHaveBeenCalledTimes(1))
    expect(screen.getByText('P')).toBeTruthy()
    expect(screen.queryByRole('img')).toBeNull()
  })

  it('descarga la foto, la muestra y revoca la URL al desmontar', async () => {
    vi.spyOn(perfilService, 'descargarFoto').mockResolvedValue(new Blob(['webp'], { type: 'image/webp' }))

    const { container, unmount } = render(
      <Avatar
        usuario={{ email: 'ana@x.co', fotoVersion: '999' }}
        tamano={42}
      />,
    )

    await waitFor(() => {
      const img = container.querySelector('img')
      expect(img?.getAttribute('src')).toBe('blob:avatar-1')
    })

    unmount()
    expect(revokeUrl).toHaveBeenCalledWith('blob:avatar-1')
  })
})
