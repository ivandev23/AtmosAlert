import {
  useEffect, useLayoutEffect, useRef, useState,
  type ButtonHTMLAttributes, type CSSProperties, type FocusEvent, type KeyboardEvent, type PointerEvent, type ReactNode,
} from 'react'

export type LadoTooltip = 'top' | 'bottom' | 'left' | 'right'

const OPUESTO: Record<LadoTooltip, LadoTooltip> = { top: 'bottom', bottom: 'top', left: 'right', right: 'left' }
const RETARDO_MOUSE_MS = 350
const PULSACION_LARGA_MS = 450
const DURACION_TACTIL_MS = 2200

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** Texto del tooltip; también es la etiqueta accesible si no se da aria-label. */
  tip: ReactNode
  lado?: LadoTooltip
  /** Atajo de teclado que se muestra en el tooltip, p. ej. "F". */
  atajo?: string
  /** Contenedor que limita el tooltip (selector CSS para `closest`). Por defecto, la ventana. */
  limite?: string
  /** Clase extra para la burbuja del tooltip (p. ej. ancho o layout enriquecido). */
  burbujaClassName?: string
  /** Retardo al pasar el mouse en ms. Por defecto 350 ms. */
  retardoMs?: number
  /** Permite mantener abierto el tooltip desde un contenedor padre (p. ej. toda la tarjeta). */
  forzadoVisible?: boolean
  onCerrar?: () => void
}

/**
 * Botón con tooltip propio:
 * - Mouse: aparece tras una breve pausa y se va al salir o al hacer clic.
 * - Teclado: aparece al enfocar con Tab (focus-visible) y se cierra con Escape.
 * - Táctil: aparece con pulsación larga y se oculta solo; un toque normal no lo muestra.
 * - Si no cabe del lado pedido se coloca del lado opuesto y se corre para no salirse.
 */
export function BotonTip({
  tip,
  lado = 'top',
  atajo,
  limite,
  burbujaClassName = '',
  retardoMs = RETARDO_MOUSE_MS,
  forzadoVisible = false,
  onCerrar,
  className = '',
  children,
  ...boton
}: Props) {
  const [visible, setVisible] = useState(false)
  const abierto = visible || forzadoVisible
  const [posicion, setPosicion] = useState<{ lado: LadoTooltip; dx: number; dy: number }>({ lado, dx: 0, dy: 0 })
  const temporizador = useRef(0)
  const envoltura = useRef<HTMLSpanElement>(null)
  const burbuja = useRef<HTMLSpanElement>(null)
  const yaVolteo = useRef(false)
  const ajustes = useRef(0)

  const limpiar = () => window.clearTimeout(temporizador.current)
  const mostrar = (retardo: number, duracion?: number) => {
    limpiar()
    temporizador.current = window.setTimeout(() => {
      yaVolteo.current = false
      ajustes.current = 0
      setPosicion({ lado, dx: 0, dy: 0 })
      setVisible(true)
      if (duracion) temporizador.current = window.setTimeout(() => setVisible(false), duracion)
    }, retardo)
  }
  const ocultar = () => {
    limpiar()
    setVisible(false)
    onCerrar?.()
  }

  useEffect(() => () => window.clearTimeout(temporizador.current), [])

  // Corrige el lado y el desplazamiento si la burbuja se sale del contenedor (con tope para evitar bucles).
  useLayoutEffect(() => {
    if (!abierto) {
      yaVolteo.current = false
      ajustes.current = 0
      return
    }
    if (!burbuja.current || !envoltura.current || ajustes.current >= 4) return

    const caja = burbuja.current.getBoundingClientRect()
    if (caja.width === 0 && caja.height === 0) return

    const cont = (limite ? envoltura.current.closest(limite) : null)?.getBoundingClientRect()
      ?? new DOMRect(0, 0, window.innerWidth, window.innerHeight)
    const m = 6

    let nuevoLado = posicion.lado
    if (!yaVolteo.current && posicion.lado === lado) {
      if (posicion.lado === 'top' && caja.top < cont.top + m) nuevoLado = 'bottom'
      else if (posicion.lado === 'bottom' && caja.bottom > cont.bottom - m) nuevoLado = 'top'
      else if (posicion.lado === 'left' && caja.left < cont.left + m) nuevoLado = 'right'
      else if (posicion.lado === 'right' && caja.right > cont.right - m) nuevoLado = 'left'
    }

    if (nuevoLado !== posicion.lado && nuevoLado === OPUESTO[lado]) {
      yaVolteo.current = true
      ajustes.current += 1
      setPosicion({ lado: nuevoLado, dx: 0, dy: 0 })
      return
    }

    let deltaX = 0
    let deltaY = 0
    if (nuevoLado === 'top' || nuevoLado === 'bottom') {
      if (caja.left < cont.left + m) deltaX = cont.left + m - caja.left
      else if (caja.right > cont.right - m) deltaX = cont.right - m - caja.right
    } else {
      if (caja.top < cont.top + m) deltaY = cont.top + m - caja.top
      else if (caja.bottom > cont.bottom - m) deltaY = cont.bottom - m - caja.bottom
    }

    const nextDx = Math.abs(deltaX) >= 1 ? Math.round(posicion.dx + deltaX) : posicion.dx
    const nextDy = Math.abs(deltaY) >= 1 ? Math.round(posicion.dy + deltaY) : posicion.dy
    if (nextDx !== posicion.dx || nextDy !== posicion.dy) {
      ajustes.current += 1
      setPosicion({ lado: nuevoLado, dx: nextDx, dy: nextDy })
    }
  }, [abierto, posicion, lado, limite])

  const { onPointerEnter, onPointerLeave, onPointerDown, onPointerUp, onFocus, onBlur, onKeyDown, onClick } = boton

  return (
    <span ref={envoltura} className="tip">
      <button
        type="button"
        aria-label={typeof tip === 'string' ? tip : undefined}
        {...boton}
        className={className}
        onPointerEnter={(e: PointerEvent<HTMLButtonElement>) => {
          if (e.pointerType === 'mouse') mostrar(retardoMs)
          onPointerEnter?.(e)
        }}
        onPointerLeave={(e: PointerEvent<HTMLButtonElement>) => {
          if (e.pointerType === 'mouse') ocultar()
          onPointerLeave?.(e)
        }}
        onPointerDown={(e: PointerEvent<HTMLButtonElement>) => {
          if (e.pointerType === 'mouse') {
            if (!forzadoVisible) ocultar()
          } else {
            mostrar(PULSACION_LARGA_MS, DURACION_TACTIL_MS)
          }
          onPointerDown?.(e)
        }}
        onPointerUp={(e: PointerEvent<HTMLButtonElement>) => {
          // Un toque corto cancela la pulsación larga antes de que aparezca.
          if (e.pointerType !== 'mouse' && !abierto) limpiar()
          onPointerUp?.(e)
        }}
        onClick={(e) => {
          if (visible && !forzadoVisible) ocultar()
          onClick?.(e)
        }}
        onFocus={(e: FocusEvent<HTMLButtonElement>) => {
          if (e.currentTarget.matches(':focus-visible')) mostrar(0)
          onFocus?.(e)
        }}
        onBlur={(e: FocusEvent<HTMLButtonElement>) => {
          ocultar()
          onBlur?.(e)
        }}
        onKeyDown={(e: KeyboardEvent<HTMLButtonElement>) => {
          if (e.key === 'Escape' && abierto) {
            e.stopPropagation()
            ocultar()
          }
          onKeyDown?.(e)
        }}
        onContextMenu={(e) => e.preventDefault()}
      >
        {children}
      </button>
      {abierto && (
        <span
          ref={burbuja}
          className={`tip__burbuja tip__burbuja--${posicion.lado} ${burbujaClassName}`.trim()}
          style={{ '--dx': `${posicion.dx}px`, '--dy': `${posicion.dy}px` } as CSSProperties}
          aria-hidden={typeof tip === 'string' ? true : undefined}
        >
          {tip}
          {atajo && <kbd>{atajo}</kbd>}
        </span>
      )}
    </span>
  )
}
