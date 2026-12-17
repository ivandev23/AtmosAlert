import { describe, expect, it } from 'vitest'
import { esDeNoche } from './weather'

describe('esDeNoche', () => {
  it('usa la zona horaria de la ubicación para distinguir día y noche', () => {
    // 2026-12-15T03:00:00Z => 22:00 en Bogotá (noche), 12:00 en Tokio (día)
    const instante = new Date('2026-12-15T03:00:00Z')
    expect(esDeNoche('America/Bogota', undefined, instante)).toBe(true)
    expect(esDeNoche('Asia/Tokyo', undefined, instante)).toBe(false)
  })

  it('considera noche de 18:00 a 05:59 y día de 06:00 a 17:59 en la zona horaria', () => {
    // America/Bogota es UTC-5 todo el año
    expect(esDeNoche('America/Bogota', undefined, new Date('2026-12-15T04:59:00Z'))).toBe(true) // 23:59
    expect(esDeNoche('America/Bogota', undefined, new Date('2026-12-15T05:00:00Z'))).toBe(true) // 00:00 medianoche
    expect(esDeNoche('America/Bogota', undefined, new Date('2026-12-15T10:59:00Z'))).toBe(true) // 05:59
    expect(esDeNoche('America/Bogota', undefined, new Date('2026-12-15T11:00:00Z'))).toBe(false) // 06:00
    expect(esDeNoche('America/Bogota', undefined, new Date('2026-12-15T22:59:00Z'))).toBe(false) // 17:59
    expect(esDeNoche('America/Bogota', undefined, new Date('2026-12-15T23:00:00Z'))).toBe(true) // 18:00
  })

  it('usa la hora de actualizado como respaldo cuando no hay zona horaria válida', () => {
    const mediodia = new Date('2026-12-15T17:00:00Z')
    expect(esDeNoche(undefined, '2026-12-14T21:30', mediodia)).toBe(true)
    expect(esDeNoche('Zona/Invalida', '2026-12-14T11:15', mediodia)).toBe(false)
  })
})
