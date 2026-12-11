import { describe, expect, it } from 'vitest'
import { aCelsius, aUnidad, simboloUnidad } from './temperatura'

describe('temperatura', () => {
  it('convierte de Celsius a Fahrenheit y mantiene Celsius sin cambios', () => {
    expect(aUnidad(0, 'F')).toBe(32)
    expect(aUnidad(100, 'F')).toBe(212)
    expect(aUnidad(20, 'C')).toBe(20)
  })

  it('convierte de vuelta a Celsius conservando precisión', () => {
    expect(aCelsius(aUnidad(23.5, 'F'), 'F')).toBeCloseTo(23.5, 6)
    expect(aCelsius(32, 'F')).toBe(0)
    expect(aCelsius(18, 'C')).toBe(18)
  })

  it('devuelve el símbolo correcto de unidad', () => {
    expect(simboloUnidad('C')).toBe('°C')
    expect(simboloUnidad('F')).toBe('°F')
  })
})
