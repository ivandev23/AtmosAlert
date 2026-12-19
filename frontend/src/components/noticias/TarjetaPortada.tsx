import { ExternalLink } from 'lucide-react'
import { useState } from 'react'
import type { NoticiaClima } from '../../types'

function hace(fecha: string) {
  const minutos = Math.max(0, Math.floor((Date.now() - Date.parse(fecha)) / 60000))
  if (minutos < 1) return 'Ahora'
  if (minutos < 60) return 'hace ' + minutos + ' min'
  if (minutos < 1440) return 'hace ' + Math.floor(minutos / 60) + ' h'
  const dias = Math.floor(minutos / 1440)
  return dias === 1 ? 'hace 1 día' : 'hace ' + dias + ' días'
}

export function TarjetaPortada({ noticia: n }: { noticia: NoticiaClima }) {
  const [fallo, setFallo] = useState(false)
  return (
    <article className="portada">
      <img src={fallo || !n.imagenUrl ? '/nube.svg' : n.imagenUrl}
        loading="lazy" decoding="async" alt={n.titulo} onError={() => setFallo(true)} />
      <div className="portada__datos">
        <strong>{n.fuente}</strong>
        <time dateTime={n.publicadaEn}>{hace(n.publicadaEn)}</time>
      </div>
      <h3>{n.titulo}</h3>
      {n.descripcion && <p>{n.descripcion}</p>}
      <a href={n.enlace} target="_blank" rel="noopener noreferrer" aria-label={'Leer más sobre ' + n.titulo}>
        Leer más <ExternalLink size={15} aria-hidden="true" />
      </a>
    </article>
  )
}
