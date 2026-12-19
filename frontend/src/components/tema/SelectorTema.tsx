import { Monitor, Moon, Sun } from 'lucide-react'
import type { PreferenciaTema } from '../../hooks/useTema'
import { SelectorOpciones } from '../ui/SelectorOpciones'
import './selectorTema.css'

const opciones = [
  { valor: 'claro', nombre: 'Claro', Icono: Sun },
  { valor: 'oscuro', nombre: 'Oscuro', Icono: Moon },
  { valor: 'sistema', nombre: 'Sistema', Icono: Monitor },
] as const

interface Props {
  preferencia: PreferenciaTema
  elegir: (valor: PreferenciaTema) => void
}

export function SelectorTema({ preferencia, elegir }: Props) {
  return (
    <SelectorOpciones clase="selector-tema" etiqueta="Tema"
      opciones={opciones} valor={preferencia} elegir={elegir} />
  )
}
