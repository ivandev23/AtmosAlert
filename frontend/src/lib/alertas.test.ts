import { describe, expect, it } from 'vitest'
import { categoriaDeAlerta, detalleDeAlerta, explicacionTipoAlerta } from './alertas'

describe('mapeo evento → categoría/imagen de alerta y explicaciones', () => {
  it.each([
    ['Tornado Watch', 'tornado'],
    ['Aviso de tornado', 'tornado'],
    ['Severe Thunderstorm Warning', 'tormenta'],
    ['Flash Flood Warning', 'inundacion'],
    ['Vigilancia de inundaciones', 'inundacion'],
    ['Hurricane Warning', 'ciclon'],
    ['Tropical Storm Watch', 'ciclon'],
    ['Aviso de huracán', 'ciclon'],
    ['Winter Storm Warning', 'invierno'],
    ['Blizzard Warning', 'invierno'],
    ['Ice Storm Warning', 'invierno'],
    ['Excessive Heat Warning', 'calor'],
    ['Heat Advisory', 'calor'],
    ['Wind Advisory', 'viento'],
    ['High Wind Warning', 'viento'],
    ['Dense Fog Advisory', 'niebla'],
    ['Red Flag Warning', 'incendio'],
    ['Fire Weather Watch', 'incendio'],
    ['Evento sin categoría conocida', 'general'],
  ])('mapea "%s" a "%s"', (evento, esperado) => {
    expect(categoriaDeAlerta({ evento })).toBe(esperado)
  })

  it('distingue Vigilancia (Watch), Aviso (Warning) y Aviso informativo (Advisory)', () => {
    expect(explicacionTipoAlerta({ tipo: 'vigilancia', evento: 'Tornado Watch' })?.titulo).toMatch(/Vigilancia/i)
    expect(explicacionTipoAlerta({ tipo: 'aviso', evento: 'Aviso de tornado' })?.titulo).toMatch(/Aviso/i)
    expect(explicacionTipoAlerta({ tipo: 'aviso_informativo', evento: 'Aviso de calor' })?.titulo).toMatch(/informativo/i)

    const det = detalleDeAlerta({
      evento: 'Tornado Watch',
      severidad: 'Extrema',
      titular: 't',
      zona: 'Sedgwick',
      inicio: null,
      expira: '2026-12-16T18:00:00Z',
      fuente: 'NWS',
      categoria: 'tornado',
    })
    expect(det.etiqueta).toBe('tornado')
    expect(det.significado).toMatch(/rotatorio|tornado/i)
  })
})
