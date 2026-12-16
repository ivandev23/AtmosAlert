import { useEffect, useRef, useState } from 'react'
import { MapPinPlus, Plus, Trash2 } from 'lucide-react'
import type { Favorito, LimiteActividad } from '../../types'
import { useUnidad } from '../../hooks/useUnidad'
import { ApiError } from '../../services/api'
import {
  borrarFavorito,
  crearFavorito,
  editarFavorito,
  getActividades,
  listarFavoritos,
  type DatosFavorito,
} from '../../services/favoritosService'
import { Dialogo } from '../ui/Dialogo'
import { ErrorCard } from '../ui/ErrorCard'
import { Skeleton } from '../ui/Skeleton'
import { FormularioFavorito } from './FormularioFavorito'
import { TarjetaFavorito } from './TarjetaFavorito'
import './favoritos.css'

interface Props {
  onVerMejorDia: (f: Favorito) => void
  onVerPronostico?: (f: Favorito) => void
}

interface DatosVista {
  revision: number
  favoritos: Favorito[]
  maximo: number
  porDefecto: LimiteActividad[]
  error: string | null
}

export function VistaFavoritos({ onVerMejorDia, onVerPronostico }: Props) {
  const unidad = useUnidad()
  const [revision, setRevision] = useState(0)
  const [datos, setDatos] = useState<DatosVista | null>(null)
  const [aviso, setAviso] = useState<string | null>(null)

  const [editando, setEditando] = useState<Favorito | null>(null)
  const [abiertoForm, setAbiertoForm] = useState(false)
  const [borrando, setBorrando] = useState<Favorito | null>(null)
  const [eliminando, setEliminando] = useState(false)
  const cancelarBorradoRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    const ctrl = new AbortController()
    Promise.all([listarFavoritos(ctrl.signal), getActividades(ctrl.signal)])
      .then(([lista, actividades]) => {
        setDatos({
          revision,
          favoritos: lista.favoritos,
          maximo: lista.maximo,
          porDefecto: actividades,
          error: null,
        })
      })
      .catch((err: unknown) => {
        if (ctrl.signal.aborted) return
        setDatos((prev) => ({
          revision,
          favoritos: prev?.favoritos ?? [],
          maximo: prev?.maximo ?? 10,
          porDefecto: prev?.porDefecto ?? [],
          error: err instanceof Error ? err.message : 'No se pudieron cargar tus favoritos.',
        }))
      })
    return () => ctrl.abort()
  }, [revision])

  useEffect(() => {
    if (borrando) cancelarBorradoRef.current?.focus()
  }, [borrando])

  const recargar = () => setRevision((r) => r + 1)

  if (datos === null) {
    return (
      <div className="favoritos">
        <Skeleton className="skeleton--line" label="Cargando lugares favoritos" />
      </div>
    )
  }

  if (datos.error) {
    return (
      <div className="favoritos">
        <ErrorCard titulo="No se pudieron cargar tus favoritos" mensaje={datos.error} onRetry={recargar} />
      </div>
    )
  }

  const { favoritos, maximo, porDefecto } = datos
  const lleno = favoritos.length >= maximo

  const abrirNuevo = () => {
    setAviso(null)
    setEditando(null)
    setAbiertoForm(true)
  }

  const abrirEdicion = (f: Favorito) => {
    setAviso(null)
    setEditando(f)
    setAbiertoForm(true)
  }

  const guardar = async (entrada: DatosFavorito) => {
    try {
      if (editando) {
        const actualizado = await editarFavorito(editando.id, entrada)
        setDatos((prev) =>
          prev
            ? { ...prev, favoritos: prev.favoritos.map((f) => (f.id === actualizado.id ? actualizado : f)) }
            : prev,
        )
      } else {
        const creado = await crearFavorito(entrada)
        setDatos((prev) => (prev ? { ...prev, favoritos: [...prev.favoritos, creado] } : prev))
      }
      setAbiertoForm(false)
      setEditando(null)
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) {
        setAbiertoForm(false)
        setEditando(null)
        setAviso('Este lugar ya no existe.')
        recargar()
      }
      throw err
    }
  }

  const confirmarBorrado = async () => {
    if (!borrando || eliminando) return
    setEliminando(true)
    try {
      await borrarFavorito(borrando.id)
      const borradoId = borrando.id
      setDatos((prev) =>
        prev ? { ...prev, favoritos: prev.favoritos.filter((f) => f.id !== borradoId) } : prev,
      )
      setBorrando(null)
    } catch (err) {
      setBorrando(null)
      if (err instanceof ApiError && err.status === 404) {
        setAviso('Este lugar ya no existe.')
        recargar()
      } else {
        setAviso(err instanceof Error ? err.message : 'No se pudo eliminar el lugar.')
      }
    } finally {
      setEliminando(false)
    }
  }

  return (
    <div className="favoritos">
      <div className="favoritos__barra">
        <p className="favoritos__contador">
          <strong>{favoritos.length} de {maximo}</strong> lugares guardados
        </p>
        <button type="button" className="btn btn--primary" onClick={abrirNuevo} disabled={lleno}>
          <Plus size={18} aria-hidden="true" /> Agregar
        </button>
      </div>

      {lleno && (
        <p className="note" role="status">
          Llegaste al máximo de {maximo} lugares favoritos. Elimina uno si quieres guardar otro.
        </p>
      )}

      {aviso && <p className="auth-status auth-status--error" role="alert">{aviso}</p>}

      {favoritos.length === 0 ? (
        <section className="card favoritos__vacio">
          <MapPinPlus size={36} aria-hidden="true" />
          <h2 className="favoritos__vacio-titulo">Todavía no tienes lugares favoritos</h2>
          <p className="muted">
            Guarda tus parques, rutas o playas frecuentes y personaliza los límites para cada actividad.
          </p>
          <button type="button" className="btn btn--primary" onClick={abrirNuevo}>
            <Plus size={18} aria-hidden="true" /> Agregar lugar
          </button>
        </section>
      ) : (
        <ul className="favoritos__lista">
          {favoritos.map((fav) => (
            <li key={fav.id}>
              <TarjetaFavorito
                favorito={fav}
                onVerMejorDia={onVerMejorDia}
                onVerPronostico={onVerPronostico}
                onEditar={abrirEdicion}
                onBorrar={setBorrando}
              />
            </li>
          ))}
        </ul>
      )}

      <FormularioFavorito
        abierto={abiertoForm}
        inicial={editando}
        porDefecto={porDefecto}
        unidad={unidad}
        onCerrar={() => {
          setAbiertoForm(false)
          setEditando(null)
        }}
        onGuardar={guardar}
      />

      <Dialogo
        abierto={borrando !== null}
        titulo="¿Eliminar lugar favorito?"
        onCerrar={() => !eliminando && setBorrando(null)}
        ancho={440}
      >
        {borrando && (
          <>
            <p>
              Vas a eliminar <strong>{borrando.nombre}</strong> junto con sus límites personalizados. Esta acción no se
              puede deshacer.
            </p>
            <div className="dialogo__acciones">
              <button
                ref={cancelarBorradoRef}
                type="button"
                className="btn btn--soft"
                onClick={() => setBorrando(null)}
                disabled={eliminando}
              >
                Cancelar
              </button>
              <button
                type="button"
                className="btn btn--peligro"
                onClick={confirmarBorrado}
                disabled={eliminando}
                aria-busy={eliminando}
              >
                <Trash2 size={18} aria-hidden="true" /> {eliminando ? 'Eliminando…' : 'Sí, eliminar'}
              </button>
            </div>
          </>
        )}
      </Dialogo>
    </div>
  )
}
