export type ZonaMapaId = 'colombia' | 'latinoamerica' | 'canada' | 'eeuu'

export interface ZonaMapa {
  id: ZonaMapaId
  etiqueta: string
  limites: [[number, number], [number, number]]
}

export const ZONAS_MAPA: ZonaMapa[] = [
  { id: 'colombia', etiqueta: 'Colombia', limites: [[-4.3, -79.2], [12.7, -66.8]] },
  { id: 'latinoamerica', etiqueta: 'Latinoamérica', limites: [[-55.0, -118.0], [32.7, -34.0]] },
  { id: 'canada', etiqueta: 'Canadá', limites: [[41.7, -141.0], [72.0, -52.6]] },
  { id: 'eeuu', etiqueta: 'EE. UU.', limites: [[24.4, -125.0], [49.4, -66.9]] },
]
