import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render } from '@testing-library/react'
import { Sky } from './Sky'

describe('Sky', () => {
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('de día con cielo despejado muestra el sol y no la luna', () => {
    const { container } = render(<Sky categoria="despejado" deNoche={false} />)
    expect(container.querySelector('.sky--noche')).toBeNull()
    expect(container.querySelector('.sky__sun')).toBeTruthy()
    expect(container.querySelector('.sky__moon')).toBeNull()
  })

  it('de noche con cielo despejado muestra el fondo nocturno, estrellas, luna y sin sol', () => {
    const { container } = render(<Sky categoria="despejado" deNoche />)
    expect(container.querySelector('.sky--noche')).toBeTruthy()
    expect(container.querySelector('.sky__moon')).toBeTruthy()
    expect(container.querySelector('.sky__stars')).toBeTruthy()
    expect(container.querySelector('.sky__sun')).toBeNull()
  })

  it('de noche con lluvia muestra fondo nocturno, luna y gotas de lluvia sin copos', () => {
    const { container } = render(<Sky categoria="lluvia" deNoche />)
    expect(container.querySelector('.sky--noche')).toBeTruthy()
    expect(container.querySelector('.sky__moon')).toBeTruthy()
    expect(container.querySelectorAll('.drop').length).toBeGreaterThan(0)
    expect(container.querySelectorAll('.flake').length).toBe(0)
  })

  it('de noche con nieve muestra fondo nocturno, luna y copos de nieve sin gotas', () => {
    const { container } = render(<Sky categoria="nieve" deNoche />)
    expect(container.querySelector('.sky--noche')).toBeTruthy()
    expect(container.querySelector('.sky__moon')).toBeTruthy()
    expect(container.querySelectorAll('.flake').length).toBeGreaterThan(0)
    expect(container.querySelectorAll('.drop').length).toBe(0)
  })

  it('de noche con tormenta muestra fondo nocturno y lluvia', () => {
    const { container } = render(<Sky categoria="tormenta" deNoche />)
    expect(container.querySelector('.sky--noche')).toBeTruthy()
    expect(container.querySelectorAll('.drop').length).toBeGreaterThan(0)
  })

  it('anima la lluvia de noche por CSS transform sin usar top dinámico y respeta movimiento reducido', () => {
    const { container, unmount } = render(<Sky categoria="lluvia" deNoche />)
    const gota = container.querySelector('.drop') as HTMLElement
    expect(gota.style.top).toBe('')
    expect(gota.style.animationName).toBe('')
    expect(container.querySelector('.sky--reducido')).toBeNull()
    unmount()

    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: query.includes('prefers-reduced-motion'),
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }))

    const { container: reducidoContainer } = render(<Sky categoria="lluvia" deNoche />)
    expect(reducidoContainer.querySelector('.sky--reducido')).toBeTruthy()
    const gotaReducida = reducidoContainer.querySelector('.drop') as HTMLElement
    expect(gotaReducida.style.top).toContain('%')
  })
})
