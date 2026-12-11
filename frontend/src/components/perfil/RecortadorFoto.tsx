import { useEffect, useId, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { calcularRecorte, recortarA256 } from '../../lib/recorte'
import { Dialogo } from '../ui/Dialogo'

const LADO = 256
const PASO_TECLA = 0.08

interface Props {
  archivo: File | null
  guardando: boolean
  error: string | null
  onCancelar: () => void
  onGuardar: (imagen: Blob) => void
}

export function RecortadorFoto({ archivo, guardando, error, onCancelar, onGuardar }: Props) {
  return (
    <Dialogo abierto={archivo !== null} titulo="Recorta tu foto" onCerrar={onCancelar} ancho={420}>
      {archivo && (
        <Contenido
          archivo={archivo}
          guardando={guardando}
          error={error}
          onCancelar={onCancelar}
          onGuardar={onGuardar}
        />
      )}
    </Dialogo>
  )
}

function Contenido({ archivo, guardando, error, onCancelar, onGuardar }: Props & { archivo: File }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const arrastreRef = useRef<{ x: number; y: number } | null>(null)
  const [imagen, setImagen] = useState<HTMLImageElement | null>(null)
  const [falloLectura, setFalloLectura] = useState(false)
  const [zoom, setZoom] = useState(1)
  const [panX, setPanX] = useState(0)
  const [panY, setPanY] = useState(0)
  const zoomId = useId()

  useEffect(() => {
    const url = URL.createObjectURL(archivo)
    const img = new Image()
    img.onload = () => setImagen(img)
    img.onerror = () => setFalloLectura(true)
    img.src = url
    return () => URL.revokeObjectURL(url)
  }, [archivo])

  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx || !imagen) return
    const r = calcularRecorte(imagen.naturalWidth, imagen.naturalHeight, zoom, panX, panY)
    ctx.clearRect(0, 0, LADO, LADO)
    ctx.drawImage(imagen, r.x, r.y, r.lado, r.lado, 0, 0, LADO, LADO)
  }, [imagen, zoom, panX, panY])

  const acotar = (v: number) => Math.max(-1, Math.min(1, v))

  const iniciarArrastre = (e: PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture?.(e.pointerId)
    arrastreRef.current = { x: e.clientX, y: e.clientY }
  }

  const moverArrastre = (e: PointerEvent<HTMLCanvasElement>) => {
    if (!arrastreRef.current) return
    const dx = e.clientX - arrastreRef.current.x
    const dy = e.clientY - arrastreRef.current.y
    arrastreRef.current = { x: e.clientX, y: e.clientY }
    setPanX((v) => acotar(v - dx / 100))
    setPanY((v) => acotar(v - dy / 100))
  }

  const soltarArrastre = () => {
    arrastreRef.current = null
  }

  const teclasCanvas = (e: KeyboardEvent<HTMLCanvasElement>) => {
    if (e.key === 'ArrowLeft') { e.preventDefault(); setPanX((v) => acotar(v - PASO_TECLA)) }
    else if (e.key === 'ArrowRight') { e.preventDefault(); setPanX((v) => acotar(v + PASO_TECLA)) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setPanY((v) => acotar(v - PASO_TECLA)) }
    else if (e.key === 'ArrowDown') { e.preventDefault(); setPanY((v) => acotar(v + PASO_TECLA)) }
    else if (e.key === '+' || e.key === '=') { e.preventDefault(); setZoom((z) => Math.min(3, z + 0.1)) }
    else if (e.key === '-') { e.preventDefault(); setZoom((z) => Math.max(1, z - 0.1)) }
  }

  const guardar = async () => {
    if (!imagen) return
    const r = calcularRecorte(imagen.naturalWidth, imagen.naturalHeight, zoom, panX, panY)
    onGuardar(await recortarA256(imagen, r))
  }

  return (
    <>
      <p className="muted">Arrastra la imagen o usa las flechas y el zoom para encuadrarla en 256×256 px.</p>

      {falloLectura ? (
        <p className="auth-status auth-status--error" role="alert">No pudimos leer esa imagen. Prueba con otro archivo.</p>
      ) : (
        <div className="recorte">
          <canvas
            ref={canvasRef}
            width={LADO}
            height={LADO}
            tabIndex={0}
            className="recorte__canvas"
            aria-label="Vista previa del recorte; arrastra o usa las flechas del teclado para mover el encuadre"
            onPointerDown={iniciarArrastre}
            onPointerMove={moverArrastre}
            onPointerUp={soltarArrastre}
            onPointerCancel={soltarArrastre}
            onKeyDown={teclasCanvas}
          />
        </div>
      )}

      <div className="recorte__controles">
        <label htmlFor={zoomId}>Zoom</label>
        <input
          id={zoomId}
          type="range"
          min={1}
          max={3}
          step={0.05}
          value={zoom}
          onChange={(e) => setZoom(Number(e.target.value))}
          disabled={!imagen}
        />
      </div>

      {error && <p className="auth-status auth-status--error" role="alert">{error}</p>}

      <div className="dialogo__acciones">
        <button type="button" className="btn btn--soft" onClick={onCancelar} disabled={guardando}>Cancelar</button>
        <button
          type="button"
          className="btn btn--primary"
          onClick={guardar}
          disabled={!imagen || guardando}
          aria-busy={guardando}
        >
          {guardando ? 'Guardando…' : 'Guardar foto'}
        </button>
      </div>
    </>
  )
}
