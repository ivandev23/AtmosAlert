import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render } from '@testing-library/react'
import { Sky } from './Sky'

afterEach(() => cleanup())

describe('Sky · día y noche por condición climática', () => {
  it('muestra el sol de día en cielo despejado', () => {
    const { container } = render(<Sky categoria="despejado" />)
    expect(container.querySelector('.sky__sun')).not.toBeNull()
    expect(container.querySelector('.sky__moon')).toBeNull()
    expect(container.querySelector('.sky--noche')).toBeNull()
  })

  it('muestra luna y estrellas en noche despejada o parcial', () => {
    const { container, rerender } = render(<Sky categoria="despejado" noche />)
    expect(container.querySelector('.sky--noche')).not.toBeNull()
    expect(container.querySelector('.sky__moon')).not.toBeNull()
    expect(container.querySelector('.sky__stars')).not.toBeNull()
    expect(container.querySelector('.sky__sun')).toBeNull()

    rerender(<Sky categoria="parcial" noche />)
    expect(container.querySelector('.sky__moon')).not.toBeNull()
    expect(container.querySelectorAll('.sky__cloud').length).toBeGreaterThan(0)
  })

  it('adapta también lluvia, nieve, nublado y tormenta a paleta nocturna', () => {
    for (const cat of ['nublado', 'lluvia', 'nieve'] as const) {
      const { container, unmount } = render(<Sky categoria={cat} noche />)
      expect(container.querySelector('.sky--noche')).not.toBeNull()
      expect(container.querySelector('.sky__moon')).not.toBeNull()
      unmount()
    }

    const { container: tormenta } = render(<Sky categoria="tormenta" noche />)
    expect(tormenta.querySelector('.sky--noche')).not.toBeNull()
    expect(tormenta.querySelector('.sky__moon')).toBeNull()
  })
})
