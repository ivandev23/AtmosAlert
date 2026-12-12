import { useRef, useState, type ChangeEvent } from 'react'
import { ImagePlus, Trash2 } from 'lucide-react'
import { useAuth } from '../../hooks/useAuth'
import { validarArchivo } from '../../lib/recorte'
import { eliminarFoto, subirFoto } from '../../services/perfilService'
import { Avatar } from '../ui/Avatar'
import { RecortadorFoto } from './RecortadorFoto'

export function GestorFoto() {
  const { usuario, actualizarUsuario } = useAuth()
  const entrada = useRef<HTMLInputElement>(null)
  const [archivo, setArchivo] = useState<File | null>(null)
  const [guardando, setGuardando] = useState(false)
  const [errorRecorte, setErrorRecorte] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [aviso, setAviso] = useState<string | null>(null)

  if (!usuario) return null

  const tieneFoto = Boolean(usuario.fotoVersion)

  const alElegir = (e: ChangeEvent<HTMLInputElement>) => {
    const elegido = e.target.files?.[0]
    e.target.value = ''
    setAviso(null)
    if (!elegido) return

    const problema = validarArchivo(elegido)
    setError(problema)
    if (!problema) {
      setErrorRecorte(null)
      setArchivo(elegido)
    }
  }

  const guardar = async (imagen: Blob) => {
    setGuardando(true)
    setErrorRecorte(null)
    try {
      actualizarUsuario(await subirFoto(imagen))
      setArchivo(null)
      setAviso('Foto actualizada.')
    } catch (err) {
      setErrorRecorte(err instanceof Error ? err.message : 'No se pudo guardar la foto.')
    } finally {
      setGuardando(false)
    }
  }

  const quitar = async () => {
    setError(null)
    setAviso(null)
    try {
      await eliminarFoto()
      actualizarUsuario({ ...usuario, fotoVersion: null })
      setAviso('Foto eliminada. Se muestran tus iniciales.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo eliminar la foto.')
    }
  }

  return (
    <section className="card" aria-labelledby="foto-titulo">
      <h2 id="foto-titulo" className="card__title">Foto de perfil</h2>

      <div className="perfil__foto-cuerpo">
        <Avatar usuario={usuario} tamano={96} />
        <div className="perfil__foto-acciones">
          <input
            ref={entrada}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={alElegir}
            hidden
          />
          <div className="perfil__foto-botones">
            <button type="button" className="btn btn--soft" onClick={() => entrada.current?.click()}>
              <ImagePlus size={18} aria-hidden="true" /> {tieneFoto ? 'Cambiar foto' : 'Subir foto'}
            </button>
            {tieneFoto && (
              <button type="button" className="btn btn--outline" onClick={quitar}>
                <Trash2 size={18} aria-hidden="true" /> Eliminar foto
              </button>
            )}
          </div>
          <p className="field__hint">JPG, PNG o WebP de hasta 2 MB.</p>
        </div>
      </div>

      {error && <p className="auth-status auth-status--error" role="alert">{error}</p>}
      {aviso && <p className="auth-status auth-status--ok" role="status">{aviso}</p>}

      <RecortadorFoto
        archivo={archivo}
        guardando={guardando}
        error={errorRecorte}
        onCancelar={() => !guardando && setArchivo(null)}
        onGuardar={guardar}
      />
    </section>
  )
}
