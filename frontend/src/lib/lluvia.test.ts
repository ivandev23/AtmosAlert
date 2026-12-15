import { describe, expect, it } from 'vitest'
import { PROBABILIDAD_MAX_CON_SOL, UMBRALES_LLUVIA_DIA, clasificarDiaLluvia, horasDelDia, rangoNivelDia } from './lluvia'

describe('clasificarDiaLluvia', () => {
  it.each([
    [0, 'seco'],
    [0.09, 'seco'],
    [UMBRALES_LLUVIA_DIA.ligeraDesdeMm, 'ligera'],
    [0.99, 'ligera'],
    [UMBRALES_LLUVIA_DIA.moderadaDesdeMm, 'moderada'],
    [5, 'moderada'],
    [5.01, 'fuerte'],
    [40, 'fuerte'],
  ] as const)('%s mm es %s', (mm, nivel) => {
    expect(clasificarDiaLluvia(mm, 50).nivel).toBe(nivel)
  })

  it('un día seco con probabilidad baja muestra sol', () => {
    expect(clasificarDiaLluvia(0, PROBABILIDAD_MAX_CON_SOL - 1).conSol).toBe(true)
  })

  it('un día seco con probabilidad alta no muestra sol', () => {
    expect(clasificarDiaLluvia(0, PROBABILIDAD_MAX_CON_SOL).conSol).toBe(false)
  })

  it('un día con lluvia nunca muestra sol aunque la probabilidad sea baja', () => {
    expect(clasificarDiaLluvia(2, 5).conSol).toBe(false)
  })

  it.each([
    [0, 'Día seco'],
    [0.5, 'Lluvia ligera'],
    [3, 'Lluvia moderada'],
    [12, 'Lluvia fuerte'],
  ] as const)('%s mm se describe como "%s"', (mm, etiqueta) => {
    expect(clasificarDiaLluvia(mm, 50).etiqueta).toBe(etiqueta)
  })
})

describe('rangoNivelDia', () => {
  it.each([
    ['seco', 'Menos de 0.1 mm en el día'],
    ['ligera', 'De 0.1 a 1 mm en el día'],
    ['moderada', 'De 1 a 5 mm en el día'],
    ['fuerte', 'Más de 5 mm en el día'],
  ] as const)('%s se explica como "%s"', (nivel, texto) => {
    expect(rangoNivelDia(nivel)).toBe(texto)
  })
})

describe('horasDelDia', () => {
  const horas = [
    { hora: '2026-12-14T22:00', probabilidadLluvia: 10, precipitacionMm: 0 },
    { hora: '2026-12-14T23:00', probabilidadLluvia: 20, precipitacionMm: 0.3 },
    { hora: '2026-12-15T00:00', probabilidadLluvia: 30, precipitacionMm: 1 },
  ]

  it('devuelve solo las horas de esa fecha', () => {
    expect(horasDelDia(horas, '2026-12-14').map((h) => h.hora)).toEqual(['2026-12-14T22:00', '2026-12-14T23:00'])
  })

  it('devuelve vacío si la fecha queda fuera de las 48 h', () => {
    expect(horasDelDia(horas, '2026-12-18')).toEqual([])
  })
})
