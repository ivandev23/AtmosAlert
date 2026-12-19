import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { NoticiasHome } from './NoticiasHome'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

it('ofrece reintento si falla la carga y avisa si no hay resultados', async () => {
  vi.stubGlobal('IntersectionObserver', undefined)
  vi.stubGlobal('fetch', vi.fn().mockRejectedValueOnce(new Error())
    .mockResolvedValueOnce(Response.json({ estado: 'ok', noticias: [] })))
  render(<NoticiasHome />)
  fireEvent.click(await screen.findByRole('button', { name: 'Reintentar' }))
  await screen.findByText(/No hay noticias recientes/)
})

it('permite navegar entre las tarjetas en móvil', async () => {
  vi.stubGlobal('IntersectionObserver', undefined)
  const noticias = ['Primera', 'Segunda'].map(titulo => ({
    id: titulo, titulo, publicadaEn: new Date().toISOString(), fuente: 'Medio', enlace: 'https://medio.es',
  }))
  vi.stubGlobal('fetch', vi.fn(async () => Response.json({ estado: 'ok', noticias })))
  render(<NoticiasHome />)
  const siguiente = await screen.findByRole('button', { name: 'Noticia siguiente' })
  const lista = screen.getByText('Primera').closest('article')!.parentElement!
  lista.scrollBy = vi.fn()
  fireEvent.click(siguiente)
  expect(lista.scrollBy).toHaveBeenCalledOnce()
})

it('espera al visor, usa la nube de respaldo y filtra por tema', async () => {
  let mostrar!: () => void
  vi.stubGlobal('IntersectionObserver', class {
    constructor(cb: IntersectionObserverCallback) {
      mostrar = () => cb([{ isIntersecting: true } as IntersectionObserverEntry], this as unknown as IntersectionObserver)
    }
    observe() {}
    disconnect() {}
  })
  const noticia = {
    id: '1', titulo: 'Temporal en Paraguay', descripcion: 'Lluvias intensas', fuente: 'Medio',
    enlace: 'https://medio.es/nota', publicadaEn: new Date().toISOString(), imagenUrl: 'https://medio.es/foto',
  }
  const pedir = vi.fn(async () => Response.json({ estado: 'ok', noticias: [noticia] }))
  vi.stubGlobal('fetch', pedir)
  render(<NoticiasHome />)
  expect(pedir).not.toHaveBeenCalled()
  act(mostrar)
  const foto = await screen.findByAltText(noticia.titulo)
  fireEvent.error(foto)
  expect(foto.getAttribute('src')).toContain('nube.svg')
  expect(screen.getByRole('link').getAttribute('rel')).toBe('noopener noreferrer')
  fireEvent.click(screen.getByRole('button', { name: 'El Niño' }))
  await screen.findByText(noticia.titulo)
  expect(JSON.stringify(pedir.mock.calls)).toContain('tema=el_nino')
})
