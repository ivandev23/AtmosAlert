import { useEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useFetch } from '../../hooks/useFetch'
import { getNoticias } from '../../services/api'
import { TarjetaPortada } from './TarjetaPortada'
import './noticiasHome.css'

const filtros = [
  ['', 'Todas'],
  ['el_nino', 'El Niño'],
  ['eventos_extremos', 'Eventos extremos'],
]

export function NoticiasHome() {
  const lista = useRef<HTMLDivElement>(null)
  const zona = useRef<HTMLElement>(null)
  const [cerca, setCerca] = useState(() => typeof IntersectionObserver === 'undefined')
  const [tema, setTema] = useState('')

  useEffect(() => {
    if (cerca || !zona.current) return
    // Al volver del pie de página conservamos las tarjetas y el filtro elegido.
    const observador = new IntersectionObserver(([entrada]) => {
      if (entrada.isIntersecting) setCerca(true)
    }, { rootMargin: '300px' })
    observador.observe(zona.current)
    return () => observador.disconnect()
  }, [cerca])

  const { estado, reintentar } = useFetch(cerca ? 'portada-' + tema : null,
    signal => getNoticias({ tema, limite: 3 }, signal))

  function desplazar(direccion: number) {
    const contenedor = lista.current
    if (contenedor) contenedor.scrollBy({ left: direccion * contenedor.clientWidth })
  }

  return (
    <section className="card prensa" ref={zona} aria-labelledby="titulo-prensa">
      <div className="prensa__cabecera">
        <h2 className="card__title" id="titulo-prensa">Noticias del clima</h2>
        {estado.status === 'ready' && estado.data.noticias.length > 1 && (
          <div className="prensa__controles">
            <button aria-label="Noticia anterior" onClick={() => desplazar(-1)}><ChevronLeft size={18} /></button>
            <button aria-label="Noticia siguiente" onClick={() => desplazar(1)}><ChevronRight size={18} /></button>
          </div>
        )}
        <div className="chips" role="group" aria-label="Filtrar noticias">
          {filtros.map(([valor, nombre]) => (
            <button key={valor} className="chip" aria-pressed={tema === valor} onClick={() => setTema(valor)}>
              {nombre}
            </button>
          ))}
        </div>
      </div>
      <div aria-live="polite" aria-busy={estado.status === 'loading'}>
        {estado.status === 'loading' ? (
          <div className="prensa__lista" role="status" aria-label="Cargando noticias">
            {filtros.map(([valor]) => <div key={valor} className="skeleton skeleton--day" />)}
          </div>
        ) : estado.status === 'error' || estado.data.estado === 'no_disponible' ? (
          <p>Las noticias no están disponibles. <button className="chip" onClick={reintentar}>Reintentar</button></p>
        ) : estado.data.noticias.length === 0 ? (
          <p>No hay noticias recientes para este filtro.</p>
        ) : (
          <>
            {estado.data.estado === 'cache_respaldo' && <p>Mostramos la última actualización disponible.</p>}
            <div className="prensa__lista" ref={lista} key={tema}>
              {estado.data.noticias.map(n => <TarjetaPortada key={n.id} noticia={n} />)}
            </div>
          </>
        )}
      </div>
    </section>
  )
}
