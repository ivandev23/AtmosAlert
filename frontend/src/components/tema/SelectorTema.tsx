import { ChevronDown, Monitor, Moon, Sun } from 'lucide-react'
import type { PreferenciaTema } from '../../hooks/useTema'
import './selectorTema.css'

const opciones = {
  claro: { nombre: 'Claro', Icono: Sun },
  oscuro: { nombre: 'Oscuro', Icono: Moon },
  sistema: { nombre: 'Sistema', Icono: Monitor },
}

interface Props {
  preferencia: PreferenciaTema
  elegir: (valor: PreferenciaTema) => void
}

export function SelectorTema({ preferencia, elegir }: Props) {
  const { nombre, Icono } = opciones[preferencia]
  return (
    <label className="selector-tema" title={'Tema: ' + nombre}>
      <Icono size={17} aria-hidden="true" />
      <span aria-hidden="true">{nombre}</span>
      <ChevronDown size={14} aria-hidden="true" />
      <select aria-label="Tema" value={preferencia}
        onChange={e => elegir(e.target.value as PreferenciaTema)}>
        {Object.entries(opciones).map(([valor, opcion]) =>
          <option key={valor} value={valor}>{opcion.nombre}</option>
        )}
      </select>
    </label>
  )
}
