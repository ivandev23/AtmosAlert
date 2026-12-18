import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render } from '@testing-library/react'
import { Dialogo } from './Dialogo'

let overflowOriginal = ''

beforeEach(() => {
  overflowOriginal = document.body.style.overflow
})

afterEach(() => {
  cleanup()
  document.body.style.overflow = overflowOriginal
})

describe('Dialogo', () => {
  it('bloquea el scroll del documento al abrirse y lo restaura al cerrarse', () => {
    document.body.style.overflow = 'scroll'
    const onCerrar = vi.fn()
    const { rerender } = render(
      <Dialogo abierto titulo="Confirmación" onCerrar={onCerrar}>
        Contenido
      </Dialogo>,
    )

    expect(document.body.style.overflow).toBe('hidden')

    rerender(
      <Dialogo abierto={false} titulo="Confirmación" onCerrar={onCerrar}>
        Contenido
      </Dialogo>,
    )

    expect(document.body.style.overflow).toBe('scroll')
  })
})
