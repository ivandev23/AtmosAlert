import { describe, expect, it } from 'vitest'
import { etiquetaViento } from './viento'

describe('etiquetaViento', () => {
  it.each([
    [0, 'Calma'],
    [11, 'Suave'],
    [28, 'Moderado'],
    [49, 'Fuerte'],
    [50, 'Muy fuerte'],
    [90, 'Muy fuerte'],
  ] as const)('%s km/h es "%s"', (kmh, etiqueta) => {
    expect(etiquetaViento(kmh)).toBe(etiqueta)
  })
})
