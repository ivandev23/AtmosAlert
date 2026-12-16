import { CalendarCheck, Droplets, Pencil, Trash2 } from 'lucide-react'
import type { Favorito, Ubicacion } from '../../types'
import { usePronostico } from '../../hooks/useDatos'
import { useUnidad } from '../../hooks/useUnidad'
import { ACTIVIDADES } from '../../lib/cities'
import { obtenerFotoActividad, type ClimaFoto } from '../../lib/fotosActividad'
import { aUnidad, simboloUnidad } from '../../lib/temperatura'
import { etiquetaClima } from '../../lib/weather'
import { Skeleton } from '../ui/Skeleton'

interface Props {
  favorito: Favorito
  onVerMejorDia: (f: Favorito) => void
  onVerPronostico?: (f: Favorito) => void
  onEditar: (f: Favorito) => void
  onBorrar: (f: Favorito) => void
}

export function TarjetaFavorito({ favorito: f, onVerMejorDia, onVerPronostico, onEditar, onBorrar }: Props) {
  const unidad = useUnidad()
  const ubicacion: Ubicacion = { id: f.id, nombre: f.nombre, lat: f.latitud, lon: f.longitud }
  const { estado, reintentar } = usePronostico(ubicacion)

  const nombresActividades = ACTIVIDADES
    .filter((a) => f.actividades.some((lim) => lim.actividad === a.id))
    .map((a) => a.label)

  const actividadPrincipal = f.actividades[0]?.actividad ?? 'correr'
  let climaVisual: ClimaFoto = 'normal'
  if (estado.status === 'ready') {
    const t = estado.data.actual.temperatura
    const lluviaHoy = estado.data.dias[0]?.probabilidadLluvia ?? 0
    if (lluviaHoy >= 40) climaVisual = t <= 2 ? 'frio' : 'lluvia'
    else if (t <= 8) climaVisual = 'frio'
    else if (t >= 27) climaVisual = 'calor'
  }
  const fotoCard = obtenerFotoActividad(actividadPrincipal, climaVisual)

  return (
    <article className="card favorito" aria-label={f.nombre}>
      <header className="favorito__head">
        <div>
          <h3 className="favorito__nombre">{f.nombre}</h3>
          <p className="field__hint">{f.latitud.toFixed(3)}, {f.longitud.toFixed(3)}</p>
        </div>
        <div className="favorito__iconos">
          <button
            type="button"
            className="favorito__icono"
            onClick={() => onEditar(f)}
            aria-label={`Editar ${f.nombre}`}
            title="Editar"
          >
            <Pencil size={18} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="favorito__icono favorito__icono--borrar"
            onClick={() => onBorrar(f)}
            aria-label={`Eliminar ${f.nombre}`}
            title="Eliminar"
          >
            <Trash2 size={18} aria-hidden="true" />
          </button>
        </div>
      </header>

      <div className="favorito__clima" aria-live="polite">
        {estado.status === 'loading' && (
          <Skeleton className="skeleton--line" label={`Cargando el clima de ${f.nombre}`} />
        )}
        {estado.status === 'error' && (
          <p className="muted">
            No se pudo cargar el clima.{' '}
            <button type="button" className="auth-link" onClick={reintentar}>Reintentar</button>
          </p>
        )}
        {estado.status === 'ready' && (
          <div className="favorito__clima-fila">
            <div>
              <p className="favorito__temp">
                {Math.round(aUnidad(estado.data.actual.temperatura, unidad))}
                {simboloUnidad(unidad)}
              </p>
              <p>
                {etiquetaClima(estado.data.actual.codigoClima)}
                <span className="muted"> · lluvia hoy {`${Math.round(estado.data.dias[0]?.probabilidadLluvia ?? 0)}\u00A0%`}</span>
              </p>
            </div>
            <img className="favorito__foto" src={fotoCard.foto} alt="" aria-hidden="true" />
          </div>
        )}
      </div>

      <p className="field__hint">Actividades: {nombresActividades.join(', ')}</p>

      <div className="favorito__acciones">
        <button type="button" className="btn btn--soft" onClick={() => onVerMejorDia(f)}>
          <CalendarCheck size={17} aria-hidden="true" /> Ver mejor día
        </button>
        <button
          type="button"
          className="btn btn--soft"
          onClick={() => onVerPronostico?.(f)}
          title="Ver pronóstico y usar este lugar en el fondo"
        >
          <Droplets size={17} aria-hidden="true" /> Pronóstico
        </button>
      </div>
    </article>
  )
}
