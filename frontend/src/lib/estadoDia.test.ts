import { describe, expect, it } from 'vitest'
import { estadoIlustracion } from './estadoDia'

type Datos = Parameters<typeof estadoIlustracion>[0]

const base: Datos = {
  recomendacion: 'conviene',
  hayAlerta: false,
  codigoClima: 0, // despejado
  probabilidadLluvia: 5,
  limiteLluvia: 30,
  temperaturaMin: 14,
  limiteTemperaturaMin: 8,
}
const dia = (cambios: Partial<Datos>): Datos => ({ ...base, ...cambios })

describe('estadoIlustracion', () => {
  it('lluvia por encima del límite de la actividad -> persona con paraguas', () => {
    expect(estadoIlustracion(dia({ probabilidadLluvia: 60, recomendacion: 'con_precaucion', codigoClima: 61 }))).toBe('lluvia')
  })

  it('lluvia justo en el límite no es precaución', () => {
    expect(estadoIlustracion(dia({ probabilidadLluvia: 30 }))).toBe('soleado')
  })

  it('frío por debajo del límite y se puede salir -> persona abrigada', () => {
    expect(estadoIlustracion(dia({ temperaturaMin: 2, limiteTemperaturaMin: 8, codigoClima: 0 }))).toBe('frio')
  })

  it('frío pero con lluvia sobre el límite -> gana la lluvia', () => {
    expect(estadoIlustracion(dia({ temperaturaMin: 2, probabilidadLluvia: 70 }))).toBe('lluvia')
  })

  it('frío pero con alerta o no_conviene -> no recomienda salir abrigado', () => {
    expect(estadoIlustracion(dia({ temperaturaMin: 2, recomendacion: 'no_conviene', hayAlerta: true }))).toBeNull()
  })

  it.each([0, 1])('cielo despejado (código %i) sin precaución -> persona con gafas de sol', (codigoClima) => {
    expect(estadoIlustracion(dia({ codigoClima }))).toBe('soleado')
  })

  it('si aplican los dos estados, gana la precaución', () => {
    expect(estadoIlustracion(dia({ codigoClima: 0, probabilidadLluvia: 80 }))).toBe('lluvia')
  })

  it('cielo nublado sin lluvia no tiene ilustración', () => {
    expect(estadoIlustracion(dia({ codigoClima: 3 }))).toBeNull()
  })

  it('día despejado pero con precaución por otro motivo (p. ej. calor) no muestra gafas', () => {
    expect(estadoIlustracion(dia({ recomendacion: 'con_precaucion' }))).toBeNull()
  })

  it('día despejado con alerta vigente no muestra gafas', () => {
    expect(estadoIlustracion(dia({ recomendacion: 'no_conviene', hayAlerta: true }))).toBeNull()
  })
})

