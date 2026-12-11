import { describe, expect, it } from 'vitest'
import { iniciales } from './iniciales'

describe('iniciales', () => {
  it('toma la primera y última inicial cuando hay varias palabras en el nombre', () => {
    expect(iniciales('Ana María Ruiz', 'ana@correo.com')).toBe('AR')
  })

  it('toma una sola inicial en mayúscula si el nombre tiene una palabra', () => {
    expect(iniciales('ana', 'ana@correo.com')).toBe('A')
  })

  it('usa la inicial del correo cuando el nombre es nulo o solo espacios', () => {
    expect(iniciales(null, 'pepe@x.co')).toBe('P')
    expect(iniciales('  ', 'pepe@x.co')).toBe('P')
  })
})
