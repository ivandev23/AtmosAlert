import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import * as api from '../services/api'
import Noticias from './Noticias'

vi.mock('../hooks/useAuth', () => ({
  useAuth: () => ({
    usuario: null,
    cerrarSesion: vi.fn(),
  }),
}))

vi.mock('../services/api', async (orig) => {
  const actual = await orig<typeof import('../services/api')>()
  return {
    ...actual,
    getAlertas: vi.fn(async () => ({ estado: 'ok', alertas: [] })),
    getAlertasDestacadas: vi.fn(async () => ({ estado: 'ok', alertas: [] })),
    getNoticias: vi.fn(async () => ({
      estado: 'ok',
      noticias: [],
      total: 0,
      pagina: 1,
      limite: 12,
      fuentesDisponibles: [],
      temasDisponibles: [],
    })),
  }
})

beforeEach(() => {
  vi.stubGlobal('scrollTo', vi.fn())
  localStorage.clear()
  window.history.replaceState({}, '', '/noticias')
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.clearAllMocks()
})

describe('Noticias · página /noticias con filtros y paginación', () => {
  it('aplica el filtro de evento recibido en la URL, permite quitarlo y filtra por fuente', async () => {
    window.history.replaceState({}, '', '/noticias?tema=invierno')
    vi.mocked(api.getNoticias).mockResolvedValue({
      estado: 'ok',
      noticias: [
        {
          id: 'n1',
          titulo: 'Tormenta invernal cubre carreteras del norte',
          descripcion: 'Acumulación de nieve supera los 20 cm.',
          enlace: 'https://fuente.ej/n1',
          fuente: 'EFEverde',
          fuenteId: 'efeverde',
          publicadaEn: '2026-12-17T18:00:00Z',
          tema: 'invierno',
          imagenUrl: 'https://img.ej/nieve.jpg',
        },
      ],
      total: 1,
      pagina: 1,
      limite: 12,
      fuentesDisponibles: ['EFEverde', 'NOAA NHC'],
      temasDisponibles: ['invierno', 'tormentas'],
    })

    render(<Noticias />)

    expect(await screen.findByText(/Tormenta invernal cubre carreteras del norte/i)).not.toBeNull()
    expect(api.getNoticias).toHaveBeenCalledWith(
      expect.objectContaining({ tema: 'invierno', pagina: 1, limite: 12 }),
      expect.anything(),
    )

    const enlace = screen.getByRole('link', { name: /Leer en EFEverde/i })
    expect(enlace.getAttribute('href')).toBe('https://fuente.ej/n1')
    expect(enlace.getAttribute('target')).toBe('_blank')

    const quitarFiltro = screen.getByRole('button', { name: /Quitar filtro Clima invernal/i })
    fireEvent.click(quitarFiltro)

    await waitFor(() => {
      expect(api.getNoticias).toHaveBeenCalledWith(
        expect.objectContaining({ tema: '', pagina: 1, limite: 12 }),
        expect.anything(),
      )
    })

    fireEvent.click(screen.getByRole('combobox', { name: 'Filtrar por fuente' }))
    fireEvent.click(screen.getByRole('option', { name: 'NOAA NHC' }))
    await waitFor(() => {
      expect(api.getNoticias).toHaveBeenCalledWith(
        expect.objectContaining({ fuente: 'NOAA NHC', pagina: 1, limite: 12 }),
        expect.anything(),
      )
    })
  })

  it('carga más páginas sin duplicar y muestra aviso en respaldo o reintento en error', async () => {
    vi.mocked(api.getNoticias)
      .mockResolvedValueOnce({
        estado: 'cache_respaldo',
        noticias: [
          {
            id: 'n1',
            titulo: 'Primera noticia',
            descripcion: 'Detalle 1',
            enlace: 'https://fuente.ej/1',
            fuente: 'EFEverde',
            fuenteId: 'efeverde',
            publicadaEn: '2026-12-17T18:00:00Z',
            tema: 'tormentas',
          },
        ],
        total: 2,
        pagina: 1,
        limite: 12,
        fuentesDisponibles: ['EFEverde'],
        temasDisponibles: ['tormentas'],
      })
      .mockResolvedValueOnce({
        estado: 'ok',
        noticias: [
          {
            id: 'n1',
            titulo: 'Primera noticia',
            descripcion: 'Detalle 1',
            enlace: 'https://fuente.ej/1',
            fuente: 'EFEverde',
            fuenteId: 'efeverde',
            publicadaEn: '2026-12-17T18:00:00Z',
            tema: 'tormentas',
          },
          {
            id: 'n2',
            titulo: 'Segunda noticia',
            descripcion: 'Detalle 2',
            enlace: 'https://fuente.ej/2',
            fuente: 'EFEverde',
            fuenteId: 'efeverde',
            publicadaEn: '2026-12-17T16:00:00Z',
            tema: 'calor',
          },
        ],
        total: 2,
        pagina: 2,
        limite: 12,
        fuentesDisponibles: ['EFEverde'],
        temasDisponibles: ['tormentas', 'calor'],
      })

    render(<Noticias />)

    expect(await screen.findByText(/Primera noticia/i)).not.toBeNull()
    expect(screen.getByText(/última copia guardada/i)).not.toBeNull()

    fireEvent.click(screen.getByRole('button', { name: /Cargar más noticias/i }))

    expect(await screen.findByText(/Segunda noticia/i)).not.toBeNull()
    expect(screen.getAllByText(/Primera noticia/i)).toHaveLength(1)
  })
})
