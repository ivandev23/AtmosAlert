import { motion, useReducedMotion } from 'motion/react'

export function Skeleton({ className = '', label }: { className?: string; label?: string }) {
  const reducido = useReducedMotion()
  return (
    <motion.div
      className={`skeleton ${className}`}
      role={label ? 'status' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      animate={reducido ? undefined : { opacity: [0.55, 1, 0.55] }}
      transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut' }}
    />
  )
}
