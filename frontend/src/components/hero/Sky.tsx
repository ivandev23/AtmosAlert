import { useId, useMemo, useSyncExternalStore, type CSSProperties } from 'react'
import type { CategoriaCielo } from '../../types'

function suscribirReducido(alCambiar: () => void) {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return () => {}
  const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
  mq.addEventListener?.('change', alCambiar)
  return () => mq.removeEventListener?.('change', alCambiar)
}

function useMovimientoReducido(): boolean {
  return useSyncExternalStore(
    suscribirReducido,
    () => typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    () => false,
  )
}

const fondosDia: Record<CategoriaCielo, string> = {
  despejado: 'linear-gradient(180deg, #8fd0ec 0%, #d9f0fa 100%)',
  parcial: 'linear-gradient(180deg, #9cc9e3 0%, #e0eef6 100%)',
  nublado: 'linear-gradient(180deg, #aebccb 0%, #dfe6ed 100%)',
  lluvia: 'linear-gradient(180deg, #8696a8 0%, #c5d0db 100%)',
  nieve: 'linear-gradient(180deg, #c3d3e2 0%, #eef3f8 100%)',
  tormenta: 'linear-gradient(180deg, #5f6d80 0%, #a3b0c0 100%)',
}

const fondosNoche: Record<CategoriaCielo, string> = {
  despejado: 'linear-gradient(180deg, #071024 0%, #132548 58%, #1e3761 100%)',
  parcial: 'linear-gradient(180deg, #0b162d 0%, #192d52 60%, #263f6b 100%)',
  nublado: 'linear-gradient(180deg, #10192b 0%, #1f2d45 60%, #2f405c 100%)',
  lluvia: 'linear-gradient(180deg, #091120 0%, #152238 60%, #24344e 100%)',
  nieve: 'linear-gradient(180deg, #111d34 0%, #203252 60%, #344a6e 100%)',
  tormenta: 'linear-gradient(180deg, #060b16 0%, #111b2e 60%, #1d2940 100%)',
}

function colorNube(categoria: CategoriaCielo, deNoche: boolean): string {
  if (deNoche) {
    if (categoria === 'tormenta') return '#1e2a3d'
    if (categoria === 'lluvia') return '#2a3a54'
    if (categoria === 'nublado') return '#364968'
    if (categoria === 'nieve') return '#4b6082'
    return '#3b5073'
  }
  if (categoria === 'tormenta') return '#7d8a9c'
  if (categoria === 'lluvia') return '#a6b3c2'
  if (categoria === 'nublado') return '#f1f5f9'
  return '#ffffff'
}

function Nube({ x, y, escala, color, duracion, retraso }: {
  x: number; y: number; escala: number; color: string; duracion: number; retraso: number
}) {
  return (
    <svg
      className="sky__cloud"
      viewBox="0 0 120 60"
      style={{
        top: `${y}%`,
        left: `${x}%`,
        width: 220 * escala,
        animationDuration: `${duracion}s`,
        animationDelay: `${retraso}s`,
      }}
      aria-hidden="true"
    >
      <path
        d="M28 50a18 18 0 0 1-2-35.9A24 24 0 0 1 72 12a20 20 0 0 1 24 18 14 14 0 0 1-2 20Z"
        fill={color}
      />
    </svg>
  )
}

function Estrellas({ tenue }: { tenue: boolean }) {
  const estrellas = useMemo(
    () =>
      Array.from({ length: 18 }, (_, i) => ({
        x: (i * 73 + 11) % 96,
        y: (i * 41 + 5) % 62,
        tamano: i % 4 === 0 ? 3 : 2,
        duracion: 2.8 + (i % 5) * 0.7,
        retraso: -(i % 7) * 0.4,
      })),
    [],
  )
  return (
    <div className="sky__stars" style={tenue ? { opacity: 0.45 } : undefined} aria-hidden="true">
      {estrellas.map((e, i) => (
        <span
          key={i}
          className="sky__star"
          style={{
            left: `${e.x}%`,
            top: `${e.y}%`,
            width: e.tamano,
            height: e.tamano,
            animationDuration: `${e.duracion}s`,
            animationDelay: `${e.retraso}s`,
          }}
        />
      ))}
    </div>
  )
}

function Luna({ opacidad }: { opacidad: number }) {
  const haloId = useId()
  return (
    <svg
      className="sky__moon"
      viewBox="0 0 200 200"
      style={{ opacity: opacidad }}
      aria-hidden="true"
    >
      <defs>
        <radialGradient id={haloId} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#fdf6d0" stopOpacity="0.35" />
          <stop offset="70%" stopColor="#fdf6d0" stopOpacity="0.08" />
          <stop offset="100%" stopColor="#fdf6d0" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="100" cy="100" r="82" fill={`url(#${haloId})`} />
      <path
        d="M116 50a46 46 0 1 0 38 72 38 38 0 0 1-38-72Z"
        fill="#f7efc4"
      />
      <circle cx="88" cy="104" r="5" fill="#e5d99e" opacity="0.55" />
      <circle cx="104" cy="122" r="3.5" fill="#e5d99e" opacity="0.45" />
    </svg>
  )
}

function Particulas({ tipo, reducido }: { tipo: 'lluvia' | 'nieve'; reducido: boolean | null }) {
  const items = useMemo(
    () =>
      Array.from({ length: tipo === 'lluvia' ? 26 : 24 }, (_, i) => ({
        x: (i * 97) % 100,
        retraso: ((i * 37) % 100) / 60,
        duracion: tipo === 'lluvia' ? 0.9 + ((i * 13) % 40) / 100 : 4 + ((i * 17) % 30) / 10,
        deriva: ((i * 29) % 40) - 20,
      })),
    [tipo],
  )
  return (
    <div className="sky__particles" aria-hidden="true">
      {items.map((p, i) => (
        <span
          key={i}
          className={tipo === 'lluvia' ? 'drop' : 'flake'}
          style={
            reducido
              ? { left: `${p.x}%`, top: `${30 + (i % 5) * 12}%` }
              : ({
                  left: `${p.x}%`,
                  animationDuration: `${p.duracion}s`,
                  animationDelay: `-${p.retraso}s`,
                  '--deriva': `${p.deriva}px`,
                } as CSSProperties)
          }
        />
      ))}
    </div>
  )
}

export function Sky({ categoria, deNoche = false }: { categoria: CategoriaCielo; deNoche?: boolean }) {
  const reducido = useMovimientoReducido()
  const nube = colorNube(categoria, deNoche)
  const nubes =
    categoria === 'despejado' ? 1 : categoria === 'parcial' ? 3 : 5
  const opacidadLuna =
    categoria === 'despejado' ? 1 : categoria === 'parcial' ? 0.95 : categoria === 'lluvia' ? 0.35 : 0.5

  return (
    <div
      className={`sky${deNoche ? ' sky--noche' : ''}${reducido ? ' sky--reducido' : ''}`}
      data-momento={deNoche ? 'noche' : 'dia'}
      style={{ background: (deNoche ? fondosNoche : fondosDia)[categoria] }}
      aria-hidden="true"
    >
      {deNoche && (categoria === 'despejado' || categoria === 'parcial' || categoria === 'nieve') && (
        <Estrellas tenue={categoria === 'nieve'} />
      )}

      {!deNoche && (categoria === 'despejado' || categoria === 'parcial') && (
        <svg className="sky__sun" viewBox="0 0 200 200">
          <g stroke="#f7c948" strokeWidth="6" strokeLinecap="round">
            {Array.from({ length: 12 }, (_, i) => (
              <line key={i} x1="100" y1="14" x2="100" y2="34" transform={`rotate(${i * 30} 100 100)`} />
            ))}
          </g>
          <circle cx="100" cy="100" r="46" fill="#fbd75b" />
        </svg>
      )}

      {deNoche && categoria !== 'tormenta' && (
        <Luna opacidad={opacidadLuna} />
      )}

      {Array.from({ length: nubes }, (_, i) => (
        <Nube
          key={i}
          x={-5 + ((i * 29) % 80)}
          y={6 + ((i * 17) % 38)}
          escala={0.7 + ((i * 3) % 5) / 6}
          color={nube}
          duracion={26 + i * 7}
          retraso={-i * 5}
        />
      ))}

      {(categoria === 'lluvia' || categoria === 'tormenta') && <Particulas tipo="lluvia" reducido={reducido} />}
      {categoria === 'nieve' && <Particulas tipo="nieve" reducido={reducido} />}
    </div>
  )
}
