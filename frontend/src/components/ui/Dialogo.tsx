import { useEffect, useId, useRef, type ReactNode } from 'react'
import { X } from 'lucide-react'
import './dialogo.css'

interface Props {
  abierto: boolean
  titulo: string
  onCerrar: () => void
  children: ReactNode
  ancho?: number
  className?: string
  fondo?: ReactNode
}

/** Modal accesible sobre <dialog> nativo: atrapa foco, cierra con Escape y al pulsar fuera. */
export function Dialogo({ abierto, titulo, onCerrar, children, ancho = 520, className, fondo }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  const tituloId = useId()

  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (abierto && !d.open && typeof d.showModal === 'function') d.showModal()
    if (!abierto && d.open && typeof d.close === 'function') d.close()
  }, [abierto])

  useEffect(() => {
    if (!abierto) return
    const overflowPrevio = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    return () => { document.body.style.overflow = overflowPrevio }
  }, [abierto])

  return (
    <dialog
      ref={ref}
      className={className ? `dialogo ${className}` : 'dialogo'}
      style={{ maxWidth: ancho }}
      aria-labelledby={tituloId}
      onClose={onCerrar}
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.preventDefault()
          onCerrar()
        }
      }}
      onCancel={(e) => {
        e.preventDefault()
        onCerrar()
      }}
      onClick={(e) => {
        if (e.target === ref.current) onCerrar()
      }}
    >
      {abierto && (
        <>
          {fondo && <div className="dialogo__fondo" aria-hidden="true">{fondo}</div>}
          <div className="dialogo__caja">
            <header className="dialogo__head">
              <h2 id={tituloId} className="dialogo__titulo">{titulo}</h2>
              <button type="button" className="dialogo__cerrar" onClick={onCerrar} aria-label="Cerrar">
                <X size={20} aria-hidden="true" />
              </button>
            </header>
            <div className="dialogo__cuerpo">{children}</div>
          </div>
        </>
      )}
    </dialog>
  )
}
