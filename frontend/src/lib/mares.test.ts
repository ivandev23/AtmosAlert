import { describe, expect, it } from 'vitest'
import { MARES } from './mares'

describe('mares del mapa', () => {
  it('incluye los océanos principales y mares internacionales', () => {
    expect(MARES.map((mar) => mar.nombre)).toEqual(expect.arrayContaining([
      'Océano Atlántico',
      'Océano Pacífico',
      'Océano Índico',
      'Mar Caribe',
      'Mar Mediterráneo',
    ]))
  })

  it('cada etiqueta tiene coordenadas válidas', () => {
    for (const mar of MARES) {
      expect(mar.lat).toBeGreaterThanOrEqual(-85)
      expect(mar.lat).toBeLessThanOrEqual(85)
      expect(mar.lon).toBeGreaterThanOrEqual(-180)
      expect(mar.lon).toBeLessThan(180)
    }
  })
})
