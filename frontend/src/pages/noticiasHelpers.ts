import type { CategoriaAlerta } from '../types'

export function AlertaIlustracionPorTema(tema: string): CategoriaAlerta {
  switch (tema) {
    case 'ciclones':
      return 'ciclon'
    case 'tormentas':
      return 'tormenta'
    case 'invierno':
      return 'invierno'
    case 'inundaciones':
      return 'inundacion'
    case 'calor':
    case 'el_nino':
      return 'calor'
    case 'viento':
      return 'viento'
    case 'incendios':
      return 'incendio'
    default:
      return 'general'
  }
}
