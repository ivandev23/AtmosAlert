import type { DiaEvaluado } from '../types'
import { categoriaCielo } from './weather'

/** Estados que tienen ilustración. Para sumar uno (viento fuerte, calor extremo...): ver REGLAS y ILUSTRACIONES. */
export type EstadoIlustracion = 'lluvia' | 'frio' | 'soleado'

type DatosEstado = Pick<
  DiaEvaluado,
  | 'recomendacion'
  | 'hayAlerta'
  | 'codigoClima'
  | 'probabilidadLluvia'
  | 'limiteLluvia'
  | 'temperaturaMin'
  | 'limiteTemperaturaMin'
>

/**
 * Reglas en orden de prioridad: gana la primera que se cumple, así la precaución
 * siempre se impone al día soleado.
 */
const REGLAS: ReadonlyArray<readonly [EstadoIlustracion, (d: DatosEstado) => boolean]> = [
  // Precaución: la lluvia supera el límite de la actividad (más adelante, el del perfil del favorito).
  ['lluvia', (d) => d.probabilidadLluvia > d.limiteLluvia],
  // Hace frío pero se puede salir (sin alerta y no es "no conviene"): recordar ir abrigado.
  ['frio', (d) => d.temperaturaMin < d.limiteTemperaturaMin && !d.hayAlerta && d.recomendacion !== 'no_conviene'],
  // Buen día: cielo despejado o mayormente despejado y nada que advertir.
  ['soleado', (d) => d.recomendacion === 'conviene' && !d.hayAlerta && categoriaCielo(d.codigoClima) === 'despejado'],
]

/** Ilustración que corresponde al día, o null si ninguna aplica. */
export function estadoIlustracion(dia: DatosEstado): EstadoIlustracion | null {
  return REGLAS.find(([, aplica]) => aplica(dia))?.[0] ?? null
}
