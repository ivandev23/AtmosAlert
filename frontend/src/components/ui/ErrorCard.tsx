import { CircleAlert, RefreshCw } from 'lucide-react'

interface Props {
  titulo: string
  mensaje: string
  onRetry: () => void
}

export function ErrorCard({ titulo, mensaje, onRetry }: Props) {
  return (
    <div className="card error-card" role="alert">
      <CircleAlert size={24} aria-hidden="true" />
      <div>
        <p className="error-card__title">{titulo}</p>
        <p className="muted">{mensaje}</p>
      </div>
      <button type="button" className="btn btn--soft" onClick={onRetry}>
        <RefreshCw size={16} aria-hidden="true" /> Reintentar
      </button>
    </div>
  )
}
