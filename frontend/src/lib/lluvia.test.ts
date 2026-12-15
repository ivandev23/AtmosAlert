import { describe, expect, it } from 'vitest'
import { PROBABILIDAD_MAX_CON_SOL, UMBRALES_LLUVIA_DIA, clasificarDiaLluvia } from './lluvia'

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
