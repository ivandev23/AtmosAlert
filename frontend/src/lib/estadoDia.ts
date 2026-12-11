import type { DiaEvaluado } from '../types'
import { categoriaCielo } from './weather'

/** Estados que tienen imagen/ilustración. Para sumar uno: ver REGLAS y FOTOS_ESTADO. */
export type EstadoIlustracion = 'lluvia' | 'calor' | 'frio' | 'soleado'

type DatosEstado = Pick<
  DiaEvaluado,
  | 'recomendacion'
  | 'hayAlerta'
  | 'codigoClima'
  | 'probabilidadLluvia'
  | 'limiteLluvia'
  | 'temperaturaMin'
  | 'temperaturaMax'
  | 'limiteTemperaturaMin'
  | 'limiteTemperaturaMax'
>

/**
 * Reglas en orden de prioridad: gana la primera que se cumple, así la precaución
 * siempre se impone al día soleado.
 */
const REGLAS: ReadonlyArray<readonly [EstadoIlustracion, (d: DatosEstado) => boolean]> = [
  // Precaución: la lluvia supera el límite de la actividad (más adelante, el del perfil del favorito).
  ['lluvia', (d) => d.probabilidadLluvia > d.limiteLluvia],
  // Calor / ola de calor por encima del límite superior de la actividad.
  ['calor', (d) => d.temperaturaMax > d.limiteTemperaturaMax && !d.hayAlerta],
  // Hace frío pero se puede salir (sin alerta y no es "no conviene"): recordar ir abrigado.
  ['frio', (d) => d.temperaturaMin < d.limiteTemperaturaMin && !d.hayAlerta && d.recomendacion !== 'no_conviene'],
  // Buen día: cielo despejado o mayormente despejado y nada que advertir.
  ['soleado', (d) => d.recomendacion === 'conviene' && !d.hayAlerta && categoriaCielo(d.codigoClima) === 'despejado'],
]

/** Ilustración que corresponde al día, o null si ninguna aplica. */
export function estadoIlustracion(dia: DatosEstado): EstadoIlustracion | null {
  return REGLAS.find(([, aplica]) => aplica(dia))?.[0] ?? null
}

/** True cuando el puntaje es óptimo (100/100) y sin alertas ni límites superados. */
export function esDiaOptimo(
  d: Pick<DiaEvaluado, 'hayAlerta' | 'puntaje' | 'recomendacion'>,
): boolean {
  return !d.hayAlerta && d.recomendacion === 'conviene' && d.puntaje === 100
}
