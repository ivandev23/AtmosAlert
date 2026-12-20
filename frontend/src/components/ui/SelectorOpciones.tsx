import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react'
import { Check, ChevronDown, type LucideIcon } from 'lucide-react'
import './selectorOpciones.css'

interface Opcion<T> {
  valor: T
  nombre: string
  Icono?: LucideIcon
}

interface Props<T extends string> {
  etiqueta: string
  opciones: readonly Opcion<T>[]
  valor: T
  elegir: (valor: T) => void
  clase?: string
}

export function SelectorOpciones<T extends string>({ etiqueta, opciones, valor, elegir, clase = '' }: Props<T>) {
  const id = useId()
  const lista = useRef<HTMLUListElement>(null)
  const contenedor = useRef<HTMLDivElement>(null)
  const [indice, destacar] = useState<number | null>(null)
  const seleccionado = Math.max(0, opciones.findIndex(opcion => opcion.valor === valor))
  const { nombre, Icono } = opciones[seleccionado]
  const abierto = indice !== null
  const activo = Math.min(indice ?? seleccionado, opciones.length - 1)

  useEffect(() => {
    if (!abierto) return
    function cerrarFuera(evento: PointerEvent) {
      if (!contenedor.current?.contains(evento.target as Node)) destacar(null)
    }
    document.addEventListener('pointerdown', cerrarFuera)
    return () => document.removeEventListener('pointerdown', cerrarFuera)
  }, [abierto])

  // La lista aprovecha el lado con más espacio sin desplazar el filtro.
  useLayoutEffect(() => {
    if (!abierto || !lista.current || !contenedor.current) return
    const { top, bottom } = contenedor.current.getBoundingClientRect()
    lista.current.classList.toggle('selector-opciones__lista--arriba', top > window.innerHeight - bottom)
  }, [abierto])

  // El foco se queda en el botón, incluso al recorrer una lista larga de fuentes.
  useEffect(() => {
    if (abierto) lista.current?.children[activo]?.scrollIntoView?.({ block: 'nearest' })
  }, [abierto, activo])

  function confirmar(posicion: number) {
    elegir(opciones[posicion].valor)
    destacar(null)
  }

  function alPulsar(evento: KeyboardEvent<HTMLButtonElement>) {
    const ultima = opciones.length - 1
    switch (evento.key) {
      case 'ArrowDown': destacar(abierto ? Math.min(ultima, activo + 1) : seleccionado); break
      case 'ArrowUp': destacar(abierto ? Math.max(0, activo - 1) : seleccionado); break
      case 'Home': destacar(0); break
      case 'End': destacar(ultima); break
      case 'Escape': destacar(null); break
      case ' ':
      case 'Enter':
        if (abierto) confirmar(activo)
        else destacar(seleccionado)
        break
      default: {
        if (evento.key.length !== 1 || evento.altKey || evento.ctrlKey || evento.metaKey) return
        const inicial = evento.key.toLowerCase()
        for (let paso = 1; paso <= opciones.length; paso++) {
          const siguiente = (activo + paso) % opciones.length
          if (opciones[siguiente].nombre.toLowerCase().startsWith(inicial)) {
            destacar(siguiente)
            break
          }
        }
      }
    }
    evento.preventDefault()
  }

  return (
    <div ref={contenedor} className={`selector-opciones ${clase}`}>
      <button type="button" role="combobox" className="selector-opciones__boton"
        aria-label={etiqueta} aria-description={nombre} aria-expanded={abierto} aria-controls={abierto ? id : undefined}
        aria-activedescendant={abierto ? id + '-' + activo : undefined}
        title={etiqueta + ': ' + nombre}
        onClick={() => destacar(abierto ? null : seleccionado)}
        onKeyDown={alPulsar} onBlur={() => destacar(null)}>
        {Icono && <Icono size={17} aria-hidden="true" />}
        <span>{nombre}</span>
        <ChevronDown size={15} aria-hidden="true" />
      </button>
      {abierto && (
        <ul ref={lista} id={id} role="listbox" aria-label={etiqueta} className="selector-opciones__lista">
          {opciones.map(({ nombre, valor: clave, Icono }, posicion) => (
            <li key={clave} id={id + '-' + posicion} role="option"
              aria-selected={clave === valor} data-activa={activo === posicion}
              onMouseDown={evento => evento.preventDefault()} onClick={() => confirmar(posicion)}>
              {Icono && <Icono size={18} aria-hidden="true" />}
              <span>{nombre}</span>
              {clave === valor && <Check size={17} strokeWidth={2.5} aria-hidden="true" />}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
