import { useMemo } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import type { CategoriaCielo } from '../../types'

const fondos: Record<CategoriaCielo, string> = {
  despejado: 'linear-gradient(180deg, #8fd0ec 0%, #d9f0fa 100%)',
  parcial: 'linear-gradient(180deg, #9cc9e3 0%, #e0eef6 100%)',
  nublado: 'linear-gradient(180deg, #aebccb 0%, #dfe6ed 100%)',
  lluvia: 'linear-gradient(180deg, #8696a8 0%, #c5d0db 100%)',
  nieve: 'linear-gradient(180deg, #c3d3e2 0%, #eef3f8 100%)',
  tormenta: 'linear-gradient(180deg, #5f6d80 0%, #a3b0c0 100%)',
}

function Nube({ x, y, escala, color, duracion, retraso, reducido }: {
  x: number; y: number; escala: number; color: string; duracion: number; retraso: number; reducido: boolean | null
}) {
  return (
    <motion.svg
      className="sky__cloud"
      viewBox="0 0 120 60"
      style={{ top: `${y}%`, left: `${x}%`, width: 220 * escala }}
      animate={reducido ? undefined : { x: [0, 60, 0] }}
      transition={{ duration: duracion, delay: retraso, repeat: Infinity, ease: 'easeInOut' }}
      aria-hidden="true"
    >
      <path
        d="M28 50a18 18 0 0 1-2-35.9A24 24 0 0 1 72 12a20 20 0 0 1 24 18 14 14 0 0 1-2 20Z"
        fill={color}
      />
    </motion.svg>
  )
}

function Particulas({ tipo, reducido }: { tipo: 'lluvia' | 'nieve'; reducido: boolean | null }) {
  const items = useMemo(
    () =>
      Array.from({ length: tipo === 'lluvia' ? 34 : 28 }, (_, i) => ({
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
        <motion.span
          key={i}
          className={tipo === 'lluvia' ? 'drop' : 'flake'}
          style={{ left: `${p.x}%` }}
          initial={reducido ? { top: `${30 + (i % 5) * 12}%` } : { top: '-8%' }}
          animate={reducido ? undefined : { top: '108%', x: tipo === 'nieve' ? p.deriva : -12 }}
          transition={{ duration: p.duracion, delay: p.retraso, repeat: Infinity, ease: 'linear' }}
        />
      ))}
    </div>
  )
}

export function Sky({ categoria }: { categoria: CategoriaCielo }) {
  const reducido = useReducedMotion()
  const oscuro = categoria === 'tormenta' || categoria === 'lluvia'
  const nube = oscuro ? (categoria === 'tormenta' ? '#7d8a9c' : '#a6b3c2') : categoria === 'nublado' ? '#f1f5f9' : '#ffffff'
  const nubes =
    categoria === 'despejado' ? 1 : categoria === 'parcial' ? 3 : 5

  return (
    <div className="sky" style={{ background: fondos[categoria] }} aria-hidden="true">
      {(categoria === 'despejado' || categoria === 'parcial') && (
        <motion.svg
          className="sky__sun"
          viewBox="0 0 200 200"
          animate={reducido ? undefined : { rotate: 360 }}
          transition={{ duration: 120, repeat: Infinity, ease: 'linear' }}
        >
          <g stroke="#f7c948" strokeWidth="6" strokeLinecap="round">
            {Array.from({ length: 12 }, (_, i) => (
              <line key={i} x1="100" y1="14" x2="100" y2="34" transform={`rotate(${i * 30} 100 100)`} />
            ))}
          </g>
          <circle cx="100" cy="100" r="46" fill="#fbd75b" />
        </motion.svg>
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
          reducido={reducido}
        />
      ))}

      {(categoria === 'lluvia' || categoria === 'tormenta') && <Particulas tipo="lluvia" reducido={reducido} />}
      {categoria === 'nieve' && <Particulas tipo="nieve" reducido={reducido} />}
    </div>
  )
}
