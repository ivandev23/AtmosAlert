import {
  useCallback, useEffect, useId, useLayoutEffect, useRef, useState,
  type CSSProperties, type PointerEvent as ReactPointerEvent, type ReactNode, type Ref,
} from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, MotionConfig, motion, useIsPresent } from 'motion/react'
import { Droplets } from 'lucide-react'
import type { DiaLluvia, DiaPronostico, HoraLluvia, Ubicacion } from '../../types'
import { useEnPantalla } from '../../hooks/useEnPantalla'
import { useUnidad } from '../../hooks/useUnidad'
import { diaCortoDe, diaLargoDe, numeroDia } from '../../lib/format'
import { clasificarDiaLluvia, formatearMm, horasDelDia } from '../../lib/lluvia'
import { aUnidad } from '../../lib/temperatura'
import { NubeLluvia } from '../ui/NubeLluvia'
import { Dialogo } from '../ui/Dialogo'
import { DetalleDiaLluvia } from './DetalleDiaLluvia'

/** Espera antes de abrir con el ratón, para que pasar por encima de varias tarjetas no las vaya abriendo. */
const RETRASO_ABRIR_MS = 150
/** Margen para llevar el ratón de la tarjeta al detalle sin que se cierre. */
const RETRASO_CERRAR_MS = 150
const ANCHO_DETALLE = 440
const MARGEN_PANTALLA = 12
/** Lo que dura la salida del diálogo en móvil; debe coincidir con la animación de detalleDiaLluvia.css. */
const SALIDA_DIALOGO_MS = 220

type Modo = 'flotante' | 'dialogo'

interface Abierto {
  fecha: string
  modo: Modo
  /** Botón del día del que nace el detalle: lo centra encima y le devuelve el foco al cerrar. */
  ancla: HTMLButtonElement
}

interface Props {
  dias: DiaLluvia[]
  temperaturas: Map<string, DiaPronostico>
  horas: HoraLluvia[]
  ubicacion: Ubicacion
}

// En pantallas estrechas un detalle de 3 tarjetas no cabe junto a la suya: ahí va como diálogo.
function modoSegunPantalla(): Modo {
  return typeof window.matchMedia === 'function' && window.matchMedia('(max-width: 640px)').matches
    ? 'dialogo'
    : 'flotante'
}

const reduceMovimiento = () =>
  typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** Lista de 7 días. Al pasar el ratón, tocar o enfocar un día, abre su detalle por encima sin mover la lista. */
export function ResumenDiasLluvia({ dias, temperaturas, horas, ubicacion }: Props) {
  const [ref, visible] = useEnPantalla<HTMLUListElement>()
  const unidad = useUnidad()
  const grados = (celsius: number) => `${Math.round(aUnidad(celsius, unidad))}°`
  const idBase = useId()

  const [abierto, setAbierto] = useState<Abierto | null>(null)
  const [saliendo, setSaliendo] = useState(false)
  const temporizador = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const temporizadorSalida = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const ultimoPuntero = useRef('')
  // El foco que devolvemos al cerrar con Escape no debe volver a abrir el detalle.
  const ignorarFoco = useRef(false)
  const flotante = useRef<HTMLDivElement>(null)

  const cancelar = () => clearTimeout(temporizador.current)
  const abrir = useCallback((fecha: string, ancla: HTMLButtonElement) => {
    clearTimeout(temporizador.current)
    setAbierto({ fecha, modo: modoSegunPantalla(), ancla })
  }, [])
  const cerrar = useCallback(() => {
    clearTimeout(temporizador.current)
    setAbierto(null)
  }, [])
  const programar = (accion: () => void, ms: number) => {
    clearTimeout(temporizador.current)
    temporizador.current = setTimeout(accion, ms)
  }

  // El diálogo nativo desaparece de golpe al cerrarse: primero se anima la salida y luego se cierra.
  const cerrarDialogo = () => {
    if (reduceMovimiento()) return cerrar()
    setSaliendo(true)
    clearTimeout(temporizadorSalida.current)
    temporizadorSalida.current = setTimeout(() => {
      setSaliendo(false)
      cerrar()
    }, SALIDA_DIALOGO_MS)
  }

  useEffect(() => () => {
    clearTimeout(temporizador.current)
    clearTimeout(temporizadorSalida.current)
  }, [])

  // La tarjeta flotante se ancla a una posición fija: al desplazar o redimensionar quedaría desfasada, así que se cierra.
  useEffect(() => {
    if (abierto?.modo !== 'flotante') return
    const { ancla } = abierto
    const alTeclear = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      cerrar()
      ignorarFoco.current = true
      ancla.focus()
      ignorarFoco.current = false
    }
    const alTocarFuera = (e: PointerEvent) => {
      const objetivo = e.target as Node
      if (flotante.current?.contains(objetivo) || ancla.contains(objetivo)) return
      cerrar()
    }
    const alMover = (e: Event) => {
      if (flotante.current?.contains(e.target as Node)) return
      cerrar()
    }
    document.addEventListener('keydown', alTeclear)
    document.addEventListener('pointerdown', alTocarFuera)
    document.addEventListener('scroll', alMover, true)
    window.addEventListener('resize', cerrar)
    return () => {
      document.removeEventListener('keydown', alTeclear)
      document.removeEventListener('pointerdown', alTocarFuera)
      document.removeEventListener('scroll', alMover, true)
      window.removeEventListener('resize', cerrar)
    }
  }, [abierto, cerrar])

  const diaAbierto = abierto ? dias.find((d) => d.fecha === abierto.fecha) : undefined
  const idDetalle = `${idBase}-detalle`
  const idTitulo = `${idBase}-titulo`
  const detalle = diaAbierto && (
    <DetalleDiaLluvia
      dia={diaAbierto}
      clima={temperaturas.get(diaAbierto.fecha)}
      horas={horasDelDia(horas, diaAbierto.fecha)}
      ubicacion={ubicacion}
      tituloId={idTitulo}
    />
  )

  return (
    <>
      <ul
        ref={ref}
        className={`lluvia__dias${visible ? '' : ' lluvia__dias--pausado'}`}
        aria-label="Resumen de lluvia de 7 días"
      >
        {dias.map((dia, i) => {
          const info = clasificarDiaLluvia(dia.precipitacionMm, dia.probabilidadMaxLluvia)
          const temp = temperaturas.get(dia.fecha)
          const activo = abierto?.fecha === dia.fecha
          return (
            <li
              key={dia.fecha}
              className={`lluvia__dia${activo ? ' lluvia__dia--activo' : ''}`}
              style={{ '--i': i } as CSSProperties}
            >
              <button
                type="button"
                className="lluvia__dia-btn"
                aria-expanded={activo}
                aria-haspopup="dialog"
                aria-controls={activo ? idDetalle : undefined}
                onPointerDown={(e) => { ultimoPuntero.current = e.pointerType }}
                onPointerEnter={(e) => {
                  if (e.pointerType !== 'mouse') return
                  const boton = e.currentTarget
                  if (activo) cancelar()
                  else programar(() => abrir(dia.fecha, boton), RETRASO_ABRIR_MS)
                }}
                onPointerLeave={(e) => {
                  if (e.pointerType !== 'mouse') return
                  programar(cerrar, RETRASO_CERRAR_MS)
                }}
                onClick={(e) => {
                  const conRaton = ultimoPuntero.current === 'mouse'
                  ultimoPuntero.current = ''
                  // Con el ratón el clic solo asegura que quede abierto; al tocar o con Enter alterna.
                  if (conRaton && activo) return
                  if (activo) cerrar()
                  else abrir(dia.fecha, e.currentTarget)
                }}
                onFocus={(e) => {
                  if (ignorarFoco.current) return
                  let porTeclado = false
                  try { porTeclado = e.currentTarget.matches(':focus-visible') } catch { /* navegador sin :focus-visible */ }
                  if (porTeclado) abrir(dia.fecha, e.currentTarget)
                }}
                onBlur={() => {
                  if (activo && abierto?.modo === 'flotante') cerrar()
                }}
              >
                <span className="lluvia__dia-nombre">
                  <strong>{i === 0 ? 'Hoy' : diaCortoDe(dia.fecha)}</strong>
                  <span>{numeroDia(dia.fecha)}</span>
                  <span className="sr-only">{diaLargoDe(dia.fecha)}</span>
                </span>
                <NubeLluvia nivel={info.nivel} conSol={info.conSol} etiqueta={info.etiqueta} />
                {temp && (
                  <span className="lluvia__dia-temp">
                    <span className="sr-only">Máxima </span>
                    <strong>{grados(temp.maxima)}</strong>
                    <span className="sr-only">, mínima </span>
                    <span className="lluvia__dia-min">{grados(temp.minima)}</span>
                  </span>
                )}
                <span className="lluvia__dia-datos">
                  <strong>
                    <Droplets size={13} aria-hidden="true" />
                    {formatearMm(dia.precipitacionMm)} mm
                  </strong>
                  <span>
                    {Math.round(dia.probabilidadMaxLluvia)}% máx.
                    <span className="lluvia__dia-sep"> · </span>
                    <span className="lluvia__dia-estado">{info.nivel === 'seco' ? 'Seco' : 'Con lluvia'}</span>
                  </span>
                </span>
              </button>
            </li>
          )
        })}
      </ul>

      {createPortal(
        // "user": con movimiento reducido solo se funde, sin crecer ni encogerse.
        <MotionConfig reducedMotion="user">
          <AnimatePresence>
            {abierto?.modo === 'flotante' && detalle && (
              <DetalleFlotante
                key={abierto.fecha}
                ref={flotante}
                id={idDetalle}
                tituloId={idTitulo}
                ancla={abierto.ancla}
                onPointerEnter={(e) => { if (e.pointerType === 'mouse') cancelar() }}
                onPointerLeave={(e) => { if (e.pointerType === 'mouse') programar(cerrar, RETRASO_CERRAR_MS) }}
              >
                {detalle}
              </DetalleFlotante>
            )}
          </AnimatePresence>
        </MotionConfig>,
        document.body,
      )}

      {abierto?.modo === 'dialogo' && detalle && (
        <Dialogo abierto titulo={`Lluvia en ${ubicacion.nombre}`} onCerrar={cerrarDialogo} ancho={ANCHO_DETALLE + 40}>
          <div className={`detalle-dialogo${saliendo ? ' detalle-dialogo--saliendo' : ''}`}>{detalle}</div>
        </Dialogo>
      )}
    </>
  )
}

interface FlotanteProps {
  ref: Ref<HTMLDivElement>
  id: string
  tituloId: string
  ancla: HTMLElement
  onPointerEnter: (e: ReactPointerEvent) => void
  onPointerLeave: (e: ReactPointerEvent) => void
  children: ReactNode
}

/**
 * Tarjeta que crece desde la del día y flota sobre la página. Va en un portal porque la fila
 * se desliza en horizontal y recortaría cualquier cosa que sobresalga de ella.
 */
function DetalleFlotante({ ref, id, tituloId, ancla, onPointerEnter, onPointerLeave, children }: FlotanteProps) {
  const caja = useRef<HTMLDivElement | null>(null)
  const presente = useIsPresent()
  const [pos, setPos] = useState<{ left: number; top: number; origen: string } | null>(null)
  const ancho = Math.min(ANCHO_DETALLE, window.innerWidth - 2 * MARGEN_PANTALLA)

  // Se mide antes de pintar para centrarla sobre su día sin que se salga de la pantalla.
  // Mientras sale ya no se recoloca: se encoge hacia donde estaba.
  useLayoutEffect(() => {
    if (!caja.current || !presente) return
    const r = ancla.getBoundingClientRect()
    const alto = caja.current.offsetHeight
    const cx = r.left + r.width / 2
    const cy = r.top + r.height / 2
    const limitar = (v: number, max: number) => Math.min(Math.max(v, MARGEN_PANTALLA), Math.max(MARGEN_PANTALLA, max))
    const left = limitar(cx - ancho / 2, window.innerWidth - ancho - MARGEN_PANTALLA)
    const top = limitar(cy - alto / 2, window.innerHeight - alto - MARGEN_PANTALLA)
    setPos({ left, top, origen: `${cx - left}px ${cy - top}px` })
  }, [ancla, ancho, children, presente])

  return (
    <motion.div
      ref={(el: HTMLDivElement | null) => {
        // Al cambiar de día conviven la que sale y la que entra: la que sale no debe borrar la referencia de la nueva.
        const anterior = caja.current
        caja.current = el
        if (typeof ref === 'function') ref(el)
        else if (ref && (el || ref.current === anterior)) ref.current = el
      }}
      id={id}
      role="dialog"
      aria-labelledby={tituloId}
      className={`detalle-flotante${pos ? ' detalle-flotante--lista' : ''}${presente ? '' : ' detalle-flotante--saliendo'}`}
      style={{
        width: ancho,
        left: pos?.left ?? 0,
        top: pos?.top ?? 0,
        transformOrigin: pos?.origen,
      }}
      // Brota desde su tarjeta con un pequeño rebote y vuelve a ella al cerrarse.
      initial={{ opacity: 0, scale: 0.34, y: 6 }}
      animate={{ opacity: 1, scale: 1, y: 0, transition: { type: 'spring', stiffness: 420, damping: 30, mass: 0.8 } }}
      exit={{ opacity: 0, scale: 0.4, y: 6, transition: { duration: 0.18, ease: [0.4, 0, 1, 1] } }}
      onPointerEnter={onPointerEnter}
      onPointerLeave={onPointerLeave}
    >
      {children}
    </motion.div>
  )
}
