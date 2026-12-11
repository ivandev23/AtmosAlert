import { describe, expect, it } from 'vitest'
import { esDiaOptimo, estadoIlustracion } from './estadoDia'

type Datos = Parameters<typeof estadoIlustracion>[0]

const base: Datos = {
  recomendacion: 'conviene',
  hayAlerta: false,
  codigoClima: 0, // despejado
  probabilidadLluvia: 5,
  limiteLluvia: 30,
  temperaturaMin: 14,
  temperaturaMax: 21,
  limiteTemperaturaMin: 8,
  limiteTemperaturaMax: 24,
}
const dia = (cambios: Partial<Datos>): Datos => ({ ...base, ...cambios })

describe('estadoIlustracion', () => {
  it('lluvia por encima del límite de la actividad -> lluvia', () => {
    expect(estadoIlustracion(dia({ probabilidadLluvia: 60, recomendacion: 'con_precaucion', codigoClima: 61 }))).toBe('lluvia')
  })

  it('lluvia justo en el límite no es precaución', () => {
    expect(estadoIlustracion(dia({ probabilidadLluvia: 30 }))).toBe('soleado')
  })

  it('calor por encima del límite máximo sin alerta -> calor', () => {
    expect(estadoIlustracion(dia({ temperaturaMax: 32.9, limiteTemperaturaMax: 24, codigoClima: 2 }))).toBe('calor')
  })

  it('frío por debajo del límite y se puede salir -> frio', () => {
    expect(estadoIlustracion(dia({ temperaturaMin: 2, limiteTemperaturaMin: 8, codigoClima: 0 }))).toBe('frio')
  })

  it('frío pero con lluvia sobre el límite -> gana la lluvia', () => {
    expect(estadoIlustracion(dia({ temperaturaMin: 2, probabilidadLluvia: 70 }))).toBe('lluvia')
  })

  it('frío pero con alerta o no_conviene -> no recomienda salir abrigado', () => {
    expect(estadoIlustracion(dia({ temperaturaMin: 2, recomendacion: 'no_conviene', hayAlerta: true }))).toBeNull()
  })

  it.each([0, 1])('cielo despejado (código %i) sin precaución -> soleado', (codigoClima) => {
    expect(estadoIlustracion(dia({ codigoClima }))).toBe('soleado')
  })

  it('si aplican lluvia y cielo despejado a la vez, gana la lluvia', () => {
    expect(estadoIlustracion(dia({ codigoClima: 0, probabilidadLluvia: 80 }))).toBe('lluvia')
  })

  it('cielo nublado sin lluvia ni extremos no tiene foto de estado', () => {
    expect(estadoIlustracion(dia({ codigoClima: 3 }))).toBeNull()
  })

  it('día despejado pero con precaución por otro motivo no muestra soleado', () => {
    expect(estadoIlustracion(dia({ recomendacion: 'con_precaucion' }))).toBeNull()
  })

  it('día despejado con alerta vigente no muestra soleado', () => {
    expect(estadoIlustracion(dia({ recomendacion: 'no_conviene', hayAlerta: true }))).toBeNull()
  })
})

describe('esDiaOptimo', () => {
  it('es true con puntaje 100, conviene y sin alerta', () => {
    expect(esDiaOptimo({ puntaje: 100, recomendacion: 'conviene', hayAlerta: false })).toBe(true)
  })

  it('es false si tiene penalización o alerta', () => {
    expect(esDiaOptimo({ puntaje: 79, recomendacion: 'conviene', hayAlerta: false })).toBe(false)
    expect(esDiaOptimo({ puntaje: 100, recomendacion: 'no_conviene', hayAlerta: true })).toBe(false)
  })
})
