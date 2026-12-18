import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { Alerta } from '../types'
import {
  cargarAlertasLeidas,
  claveDeAlerta,
  contarNoLeidas,
  marcarAlertaLeida,
  ordenarAlertasPorSeveridad,
  temaDeAlerta,
} from './alertasLeidas'

beforeEach(() => localStorage.clear())
afterEach(() => localStorage.clear())

const crearAlerta = (parcial: Partial<Alerta>): Alerta => ({
  evento: 'Aviso de clima invernal',
  severidad: 'Moderada',
  titular: 'Titular',
  zona: 'Antrim',
  inicio: '2026-12-17T12:00:00Z',
  expira: '2026-12-18T12:00:00Z',
  fuente: 'NWS',
  categoria: 'invierno',
  ...parcial,
})

describe('alertasLeidas · conteo, orden y tema', () => {
  it('calcula clave estable, marca leídas en localStorage y descuenta no leídas', () => {
    const a1 = crearAlerta({ id: 'a1' })
    const a2 = crearAlerta({ id: 'a2', evento: 'Aviso de tormenta severa', severidad: 'Severa' })

    let leidas = cargarAlertasLeidas()
    expect(contarNoLeidas([a1, a2], leidas)).toBe(2)

    leidas = marcarAlertaLeida(claveDeAlerta(a1))
    expect(leidas.has(claveDeAlerta(a1))).toBe(true)
    expect(contarNoLeidas([a1, a2], leidas)).toBe(1)

    leidas = marcarAlertaLeida(claveDeAlerta(a2))
    expect(contarNoLeidas([a1, a2], leidas)).toBe(0)
  })

  it('ordena de mayor a menor severidad y luego por fecha descendente', () => {
    const menor = crearAlerta({ id: 'm', severidad: 'Menor', inicio: '2026-12-17T18:00:00Z' })
    const moderadaVieja = crearAlerta({ id: 'mv', severidad: 'Moderada', inicio: '2026-12-17T10:00:00Z' })
    const moderadaNueva = crearAlerta({ id: 'mn', severidad: 'Moderada', inicio: '2026-12-17T16:00:00Z' })
    const extrema = crearAlerta({ id: 'e', severidad: 'Extrema', inicio: '2026-12-17T08:00:00Z' })
    const severa = crearAlerta({ id: 's', severidad: 'Severa', inicio: '2026-12-17T14:00:00Z' })

    const ordenadas = ordenarAlertasPorSeveridad([menor, moderadaVieja, moderadaNueva, extrema, severa])

    expect(ordenadas.map((a) => a.id)).toEqual(['e', 's', 'mn', 'mv', 'm'])
  })

  it('mapea eventos y categorías del NWS al tema de noticias correspondiente', () => {
    expect(temaDeAlerta(crearAlerta({ evento: 'Aviso de tornado', categoria: 'tornado' }))).toBe('tormentas')
    expect(temaDeAlerta(crearAlerta({ evento: 'Vigilancia de tormenta invernal', categoria: 'invierno' }))).toBe('invierno')
    expect(temaDeAlerta(crearAlerta({ evento: 'Aviso de huracán', categoria: 'ciclon' }))).toBe('ciclones')
    expect(temaDeAlerta(crearAlerta({ evento: 'Aviso de inundación', categoria: 'inundacion' }))).toBe('inundaciones')
    expect(temaDeAlerta(crearAlerta({ evento: 'Aviso de calor', categoria: 'calor' }))).toBe('calor')
  })
})
