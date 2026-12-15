import { useEffect, useRef, useState } from 'react'

/**
 * Indica si el elemento está en pantalla, para pausar animaciones en bucle que no se ven
 * y no gastar batería en el móvil. Sin IntersectionObserver se asume visible.
 */
export function useEnPantalla<T extends Element>() {
  const ref = useRef<T>(null)
  const [visible, setVisible] = useState(() => typeof IntersectionObserver === 'undefined')

  useEffect(() => {
    const el = ref.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    const observador = new IntersectionObserver(([entrada]) => setVisible(entrada.isIntersecting))
    observador.observe(el)
    return () => observador.disconnect()
  }, [])

  return [ref, visible] as const
}
