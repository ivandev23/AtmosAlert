import { describe, expect, it } from 'vitest'
import { esDeNochePorPronostico, esHoraNocturna, horaEnZona } from './weather'

describe('weather · detección de día y noche por hora del lugar', () => {
  it('clasifica como noche desde las 18:00 hasta las 05:59', () => {
    expect(esHoraNocturna(0)).toBe(true)
    expect(esHoraNocturna(5)).toBe(true)
    expect(esHoraNocturna(6)).toBe(false)
    expect(esHoraNocturna(12)).toBe(false)
    expect(esHoraNocturna(17)).toBe(false)
    expect(esHoraNocturna(18)).toBe(true)
    expect(esHoraNocturna(23)).toBe(true)
  })

  it('obtiene la hora exacta según la zona horaria IANA del lugar', () => {
    // 2026-12-17T03:30:00Z -> UTC = 3, Asia/Tokyo (+9) = 12, America/Bogota (-5) = 22
    const instante = new Date('2026-12-17T03:30:00Z')
    expect(horaEnZona('Asia/Tokyo', null, instante)).toBe(12)
    expect(horaEnZona('America/Bogota', null, instante)).toBe(22)
    expect(esHoraNocturna(horaEnZona('Asia/Tokyo', null, instante))).toBe(false)
    expect(esHoraNocturna(horaEnZona('America/Bogota', null, instante))).toBe(true)
  })

  it('usa la hora del string actualizado si no hay zona horaria válida', () => {
    expect(horaEnZona('', '2026-12-17T21:15')).toBe(21)
    expect(horaEnZona(undefined, '2026-12-17T09:05')).toBe(9)
  })

  it('calcula esDeNochePorPronostico combinando zonaHoraria y hora de referencia', () => {
    const instante = new Date('2026-12-17T03:30:00Z')
    expect(
      esDeNochePorPronostico(
        {
          zonaHoraria: 'America/Bogota',
          actual: { actualizado: '2026-12-16T22:30', temperatura: 26, sensacionTermica: 26, humedad: 70, vientoKmh: 10, codigoClima: 0 },
        },
        instante,
      ),
    ).toBe(true)
    expect(
      esDeNochePorPronostico(
        {
          zonaHoraria: 'Asia/Tokyo',
          actual: { actualizado: '2026-12-17T12:30', temperatura: 12, sensacionTermica: 11, humedad: 50, vientoKmh: 10, codigoClima: 0 },
        },
        instante,
      ),
    ).toBe(false)
  })
})
