import { useId } from 'react'
import { MapPin } from 'lucide-react'
import type { Favorito, Ubicacion } from '../../types'

interface Props {
  ubicacion: Ubicacion
  favoritos: Favorito[]
  favoritoId: string | null
  onSeleccionar: (favorito: Favorito | null) => void
}

export function SelectorLugar({ ubicacion, favoritos, favoritoId, onSeleccionar }: Props) {
  const selectId = useId()

  return (
    <div className="best__selector">
      <label htmlFor={selectId} className="field__label">
        <MapPin size={16} aria-hidden="true" /> Lugar a evaluar
      </label>
      <div className="field__control best__select-wrap">
        <select
          id={selectId}
          className="best__select"
          value={favoritoId ?? ''}
          onChange={(e) => {
            const id = e.target.value
            const elegido = id ? (favoritos.find((f) => f.id === id) ?? null) : null
            onSeleccionar(elegido)
          }}
        >
          <option value="">Lugar actual ({ubicacion.nombre})</option>
          {favoritos.map((f) => (
            <option key={f.id} value={f.id}>
              {f.nombre}
            </option>
          ))}
        </select>
      </div>
    </div>
  )
}
