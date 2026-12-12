import { useId, useState, type FormEvent } from 'react'
import { LockKeyhole, Mail, Save, UserRound } from 'lucide-react'
import { useAuth } from '../../hooks/useAuth'
import { ApiError } from '../../services/api'
import { guardarPerfil } from '../../services/perfilService'
import type { Unidad } from '../../types'

const NOMBRE_MAXIMO = 60

interface Errores {
  nombre?: string
  email?: string
  unidadTemperatura?: string
  passwordActual?: string
}

function validar(nombre: string, email: string, cambiaCorreo: boolean, passwordActual: string): Errores {
  const errores: Errores = {}
  if (nombre.trim().length > NOMBRE_MAXIMO) {
    errores.nombre = `El nombre no puede superar ${NOMBRE_MAXIMO} caracteres.`
  }
  if (!email.trim()) errores.email = 'Escribe tu correo electrónico.'
  else if (!/^\S+@\S+\.\S+$/.test(email.trim())) errores.email = 'Escribe un correo electrónico válido.'

  if (cambiaCorreo && !passwordActual) {
    errores.passwordActual = 'Escribe tu contraseña actual para cambiar el correo.'
  }
  return errores
}

export function FormularioPerfil() {
  const { usuario, actualizarUsuario } = useAuth()
  const nombreId = useId()
  const emailId = useId()
  const passId = useId()

  const [nombre, setNombre] = useState(usuario?.nombre ?? '')
  const [email, setEmail] = useState(usuario?.email ?? '')
  const [unidad, setUnidad] = useState<Unidad>(usuario?.unidadTemperatura === 'F' ? 'F' : 'C')
  const [passwordActual, setPasswordActual] = useState('')
  const [errores, setErrores] = useState<Errores>({})
  const [error, setError] = useState<string | null>(null)
  const [guardado, setGuardado] = useState(false)
  const [cargando, setCargando] = useState(false)

  const emailOriginal = (usuario?.email ?? '').trim().toLowerCase()
  const emailNormalizado = email.trim().toLowerCase()
  const cambiaCorreo = emailNormalizado !== '' && emailNormalizado !== emailOriginal

  const alCambiar = () => {
    setGuardado(false)
    setError(null)
  }

  const enviar = async (e: FormEvent) => {
    e.preventDefault()
    const encontrados = validar(nombre, email, cambiaCorreo, passwordActual)
    setErrores(encontrados)
    setError(null)
    setGuardado(false)
    if (Object.keys(encontrados).length > 0) return

    setCargando(true)
    try {
      const actualizado = await guardarPerfil({
        nombre: nombre.trim() || null,
        email: email.trim(),
        unidadTemperatura: unidad,
        ...(cambiaCorreo ? { passwordActual } : {}),
      })
      actualizarUsuario(actualizado)
      setPasswordActual('')
      setGuardado(true)
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.status === 409) {
          setErrores({ email: err.message })
        } else if (Object.keys(err.campos).length > 0) {
          setErrores({
            nombre: err.campos.nombre?.[0],
            email: err.campos.email?.[0],
            unidadTemperatura: err.campos.unidadTemperatura?.[0],
            passwordActual: err.campos.passwordActual?.[0],
          })
        } else {
          setError(err.message)
        }
      } else {
        setError('No se pudieron guardar los cambios.')
      }
    } finally {
      setCargando(false)
    }
  }

  return (
    <section className="card" aria-labelledby="datos-titulo">
      <h2 id="datos-titulo" className="card__title">Tus datos</h2>
      <form className="form" onSubmit={enviar} noValidate>
        <div className="field">
          <label htmlFor={nombreId} className="field__label">Nombre visible</label>
          <div className="field__control">
            <UserRound size={18} aria-hidden="true" />
            <input
              id={nombreId}
              type="text"
              autoComplete="name"
              placeholder="Cómo quieres que te llamemos"
              value={nombre}
              maxLength={NOMBRE_MAXIMO + 20}
              onChange={(e) => {
                setNombre(e.target.value)
                alCambiar()
              }}
              aria-invalid={errores.nombre ? true : undefined}
              aria-describedby={errores.nombre ? `${nombreId}-error` : undefined}
            />
          </div>
          {errores.nombre && <span id={`${nombreId}-error`} className="field__error">{errores.nombre}</span>}
        </div>

        <div className="field">
          <label htmlFor={emailId} className="field__label">Correo electrónico</label>
          <div className="field__control">
            <Mail size={18} aria-hidden="true" />
            <input
              id={emailId}
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value)
                alCambiar()
              }}
              aria-invalid={errores.email ? true : undefined}
              aria-describedby={errores.email ? `${emailId}-error` : undefined}
            />
          </div>
          {errores.email && <span id={`${emailId}-error`} className="field__error">{errores.email}</span>}
        </div>

        {cambiaCorreo && (
          <div className="field">
            <label htmlFor={passId} className="field__label">Contraseña actual</label>
            <div className="field__control">
              <LockKeyhole size={18} aria-hidden="true" />
              <input
                id={passId}
                type="password"
                autoComplete="current-password"
                placeholder="Confirma tu contraseña actual"
                value={passwordActual}
                onChange={(e) => {
                  setPasswordActual(e.target.value)
                  alCambiar()
                }}
                aria-invalid={errores.passwordActual ? true : undefined}
                aria-describedby={errores.passwordActual ? `${passId}-error` : undefined}
              />
            </div>
            {errores.passwordActual && (
              <span id={`${passId}-error`} className="field__error">{errores.passwordActual}</span>
            )}
          </div>
        )}

        <fieldset className="perfil__unidades">
          <legend className="field__label">Unidad de temperatura</legend>
          {(['C', 'F'] as const).map((u) => (
            <label key={u} className="perfil__opcion">
              <input
                type="radio"
                name="unidadTemperatura"
                value={u}
                checked={unidad === u}
                onChange={() => {
                  setUnidad(u)
                  alCambiar()
                }}
              />
              {u === 'C' ? 'Celsius (°C)' : 'Fahrenheit (°F)'}
            </label>
          ))}
        </fieldset>
        {errores.unidadTemperatura && <span className="field__error">{errores.unidadTemperatura}</span>}

        {error && <p className="auth-status auth-status--error" role="alert">{error}</p>}
        {guardado && <p className="auth-status auth-status--ok" role="status">Cambios guardados.</p>}

        <div>
          <button type="submit" className="btn btn--primary" disabled={cargando} aria-busy={cargando}>
            <Save size={18} aria-hidden="true" /> {cargando ? 'Guardando…' : 'Guardar cambios'}
          </button>
        </div>
      </form>
    </section>
  )
}
