import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { useTema } from '../../hooks/useTema'
import { SelectorTema } from './SelectorTema'

function Vista() {
  const tema = useTema()
  return <SelectorTema {...tema} />
}

const sistema = Object.assign(new EventTarget(), { matches: false })
const raiz = document.documentElement
const selector = () => screen.getByRole('combobox', { name: 'Tema' })
const elegir = (value: string) => fireEvent.change(selector(), { target: { value } })

beforeEach(() => {
  sistema.matches = false
  vi.stubGlobal('matchMedia', () => sistema)
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  localStorage.clear()
})

it('sigue al sistema por defecto y respeta la elección manual', () => {
  render(<Vista />)
  expect((selector() as HTMLSelectElement).value).toBe('sistema')
  expect(raiz.dataset.theme).toBe('light')
  sistema.matches = true
  act(() => { sistema.dispatchEvent(new Event('change')) })
  expect(raiz.dataset.theme).toBe('dark')
  elegir('claro')
  expect(raiz.dataset.theme).toBe('light')
  elegir('sistema')
  expect(raiz.dataset.theme).toBe('dark')
})

it('recupera la preferencia y deja las demás vistas sin tema al salir', () => {
  const vista = render(<Vista />)
  elegir('oscuro')
  expect(localStorage.getItem('atmos.tema')).toBe('oscuro')
  vista.unmount()
  expect(raiz.dataset.theme).toBeUndefined()
  render(<Vista />)
  expect(raiz.dataset.theme).toBe('dark')
})

it('permite cambiar de tema aunque el navegador bloquee el almacenamiento', () => {
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error() })
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error() })
  render(<Vista />)
  elegir('oscuro')
  expect(raiz.dataset.theme).toBe('dark')
})
