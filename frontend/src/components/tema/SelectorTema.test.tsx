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
function elegir(valor: string) {
  fireEvent.click(selector())
  fireEvent.click(screen.getByRole('option', { name: new RegExp(valor, 'i') }))
}

it('abre una lista propia, indica la selección y permite cancelar o confirmar con teclado', () => {
  render(<Vista />)
  const boton = selector()
  boton.focus()
  fireEvent.keyDown(boton, { key: 'ArrowDown' })
  expect(screen.getByRole('option', { selected: true }).textContent).toBe('Sistema')
  fireEvent.keyDown(boton, { key: 'Home' })
  fireEvent.keyDown(boton, { key: 'Escape' })
  expect(screen.queryByRole('listbox')).toBeNull()
  expect(boton.textContent).toBe('Sistema')
  fireEvent.click(boton)
  fireEvent.keyDown(boton, { key: 'Home' })
  fireEvent.keyDown(boton, { key: 'ArrowDown' })
  fireEvent.keyDown(boton, { key: 'Enter' })
  expect(boton.textContent).toBe('Oscuro')
  expect(document.activeElement).toBe(boton)
  expect(boton.getAttribute('aria-expanded')).toBe('false')
})

it('permite buscar por inicial y salir del selector sin confirmar', () => {
  render(<Vista />)
  const boton = selector()
  fireEvent.keyDown(boton, { key: 'o' })
  const resaltada = document.getElementById(boton.getAttribute('aria-activedescendant') ?? '')
  expect(resaltada?.textContent).toBe('Oscuro')
  fireEvent.blur(boton)
  expect(screen.queryByRole('listbox')).toBeNull()
  expect(boton.textContent).toBe('Sistema')
})

it('cierra la lista sin cambios al pulsar fuera', () => {
  render(<Vista />)
  fireEvent.click(selector())
  expect(screen.getByRole('listbox')).toBeTruthy()
  fireEvent.pointerDown(document.body)
  expect(screen.queryByRole('listbox')).toBeNull()
  expect(selector().textContent).toBe('Sistema')
})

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
  expect(selector().textContent).toBe('Sistema')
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
