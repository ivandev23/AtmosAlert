import type { ReactNode } from 'react'

interface Props {
  id: string
  icono: ReactNode
  titulo: string
  prefijo?: string
  valor: number
  min: number
  max: number
  paso?: number
  unidad: string
  nivel?: string
  onCambio: (valor: number) => void
}

/** Control táctil y con teclado para ajustar un límite climático sin cajas numéricas ni flechitas. */
export function LimiteControl({
  id,
  icono,
  titulo,
  prefijo,
  valor,
  min,
  max,
  paso = 1,
  unidad,
  nivel,
  onCambio,
}: Props) {
  const ajustar = (v: number) => onCambio(Math.min(max, Math.max(min, Math.round(v / paso) * paso)))
  const valorLimpio = Math.round(valor * 10) / 10
  const texto = [prefijo, valorLimpio, unidad].filter((x) => x !== undefined && x !== '').join(' ')

  return (
    <div className="limite">
      <div className="limite__cabecera">
        <span className="limite__icono" aria-hidden="true">{icono}</span>
        <label htmlFor={id} className="limite__titulo">{titulo}</label>
        {nivel && <span className="limite__nivel">{nivel}</span>}
      </div>
      <output className="limite__valor" htmlFor={id}>{texto}</output>
      <div className="limite__control">
        <button
          type="button"
          className="limite__paso"
          aria-label={`Bajar: ${titulo}`}
          onClick={() => ajustar(valorLimpio - paso)}
          disabled={valorLimpio <= min}
        >
          −
        </button>
        <input
          id={id}
          type="range"
          min={min}
          max={max}
          step={paso}
          value={Math.min(max, Math.max(min, valorLimpio))}
          aria-valuetext={texto}
          onChange={(e) => ajustar(Number(e.target.value))}
        />
        <button
          type="button"
          className="limite__paso"
          aria-label={`Subir: ${titulo}`}
          onClick={() => ajustar(valorLimpio + paso)}
          disabled={valorLimpio >= max}
        >
          +
        </button>
      </div>
    </div>
  )
}
