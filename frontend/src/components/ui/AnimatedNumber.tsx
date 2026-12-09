import { useEffect } from 'react'
import { animate, motion, useMotionValue, useReducedMotion, useTransform } from 'motion/react'

interface Props {
  value: number
  duration?: number
  suffix?: string
}

/** Cuenta animada hasta `value`. Con movimiento reducido muestra el valor final. */
export function AnimatedNumber({ value, duration = 0.9, suffix = '' }: Props) {
  const reducido = useReducedMotion()
  const mv = useMotionValue(reducido ? value : 0)
  const texto = useTransform(mv, (v) => `${Math.round(v)}${suffix}`)

  useEffect(() => {
    if (reducido) {
      mv.set(value)
      return
    }
    const controles = animate(mv, value, { duration, ease: 'easeOut' })
    return () => controles.stop()
  }, [value, duration, reducido, mv])

  return <motion.span>{texto}</motion.span>
}
