import { useId, useState, type FormEvent } from 'react'
import { ArrowRight, Eye, EyeOff, LockKeyhole, Mail } from 'lucide-react'
import { AuthLayout } from '../components/layout/AuthLayout'
import { ApiError } from '../services/api'
import { useAuth } from '../hooks/useAuth'
import { navegar } from '../lib/router'

const PASSWORD_MINIMO = 8

interface Errores {
  email?: string
  password?: string
  terminos?: string
}

function validar(email: string, password: string, terminos: boolean): Errores {
  const errores: Errores = {}
  if (!email.trim()) errores.email = 'Escribe tu correo electrónico.'
  else if (!/^\S+@\S+\.\S+$/.test(email.trim())) errores.email = 'Escribe un correo válido.'
  if (password.length < PASSWORD_MINIMO) errores.password = `La contraseña debe tener mínimo ${PASSWORD_MINIMO} caracteres.`
  if (!terminos) errores.terminos = 'Debes aceptar los términos para crear la cuenta.'
  return errores
}

export default function Register() {
  const emailId = useId()
  const passId = useId()
  const { registrar } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [terminos, setTerminos] = useState(false)
  const [verPass, setVerPass] = useState(false)
  const [errores, setErrores] = useState<Errores>({})
  const [error, setError] = useState<string | null>(null)
  const [cargando, setCargando] = useState(false)

  async function enviar(e: FormEvent) {
    e.preventDefault()
    const encontrados = validar(email, password, terminos)
    setErrores(encontrados)
    setError(null)
    if (Object.keys(encontrados).length > 0) return

    setCargando(true)
    try {
      await registrar(email.trim(), password) // crea la cuenta e inicia sesión
      navegar('/app', { reemplazar: true })
    } catch (err) {
      const mensaje = err instanceof Error ? err.message : 'No se pudo crear la cuenta.'
      // 409: el correo ya existe -> se muestra junto al campo; lo demás, como error general.
      if (err instanceof ApiError && err.status === 409) setErrores({ email: mensaje })
      else setError(mensaje)
    } finally {
      setCargando(false)
    }
  }

  return (
    <AuthLayout>
      <div className="auth-card">
        <p className="auth-card__eyebrow">Únete gratis</p>
        <h2 className="auth-card__title">Crea tu cuenta</h2>
        <p className="auth-card__sub">Personaliza tu experiencia y no pierdas de vista el clima.</p>

        <form className="form" onSubmit={enviar} noValidate>
          <div className="field">
            <label htmlFor={emailId} className="field__label">Correo electrónico</label>
            <div className="field__control">
              <Mail size={18} aria-hidden="true" />
              <input
                id={emailId}
                type="email"
                name="email"
                autoComplete="email"
                placeholder="tu@correo.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                aria-invalid={errores.email ? true : undefined}
                aria-describedby={errores.email ? `${emailId}-error` : undefined}
              />
            </div>
            {errores.email && <span id={`${emailId}-error`} className="field__error">{errores.email}</span>}
          </div>

          <div className="field">
            <label htmlFor={passId} className="field__label">Contraseña</label>
            <div className="field__control">
              <LockKeyhole size={18} aria-hidden="true" />
              <input
                id={passId}
                type={verPass ? 'text' : 'password'}
                name="password"
                autoComplete="new-password"
                placeholder="Crea una contraseña"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                aria-invalid={errores.password ? true : undefined}
                aria-describedby={errores.password ? `${passId}-error` : `${passId}-hint`}
              />
              <button
                type="button"
                className="field__toggle"
                onClick={() => setVerPass((v) => !v)}
                aria-label={verPass ? 'Ocultar contraseña' : 'Mostrar contraseña'}
              >
                {verPass ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
              </button>
            </div>
            {errores.password
              ? <span id={`${passId}-error`} className="field__error">{errores.password}</span>
              : <span id={`${passId}-hint`} className="field__hint">Mínimo {PASSWORD_MINIMO} caracteres.</span>}
          </div>

          <label className="auth-terms">
            <input
              type="checkbox"
              name="terminos"
              checked={terminos}
              onChange={(e) => setTerminos(e.target.checked)}
              aria-invalid={errores.terminos ? true : undefined}
            />
            <span>
              Acepto los <a href="#" onClick={(e) => e.preventDefault()}>términos</a> y la{' '}
              <a href="#" onClick={(e) => e.preventDefault()}>política de privacidad</a>.
            </span>
          </label>
          {errores.terminos && <span className="field__error">{errores.terminos}</span>}

          {error && (
            <p className="auth-status auth-status--error" role="alert">{error}</p>
          )}

          <button type="submit" className="btn btn--primary btn--block" disabled={cargando} aria-busy={cargando}>
            {cargando ? 'Creando cuenta…' : <>Crear cuenta <ArrowRight size={18} aria-hidden="true" /></>}
          </button>
        </form>

        <p className="auth-alt">
          ¿Ya tienes cuenta?{' '}
          <a
            href="/login"
            onClick={(e) => {
              e.preventDefault()
              navegar('/login')
            }}
          >
            Iniciar sesión
          </a>
        </p>
      </div>
    </AuthLayout>
  )
}
