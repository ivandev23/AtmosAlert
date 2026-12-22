import { useId, useState, type FormEvent } from 'react'
import { ArrowRight, Eye, EyeOff, LockKeyhole, Mail } from 'lucide-react'
import { useTema } from '../hooks/useTema'
import { SelectorTema } from '../components/tema/SelectorTema'
import { AuthLayout } from '../components/layout/AuthLayout'
import { useAuth } from '../hooks/useAuth'
import { navegar } from '../lib/router'

interface Errores {
  email?: string
  password?: string
}

function validar(email: string, password: string): Errores {
  const errores: Errores = {}
  if (!email.trim()) errores.email = 'Escribe tu correo electrónico.'
  else if (!/^\S+@\S+\.\S+$/.test(email.trim())) errores.email = 'Escribe un correo válido.'
  if (!password) errores.password = 'Escribe tu contraseña.'
  return errores
}

export default function Login() {
  const tema = useTema()
  const emailId = useId()
  const passId = useId()
  const { iniciarSesion, aviso, limpiarAviso } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [recordar, setRecordar] = useState(false)
  const [verPass, setVerPass] = useState(false)
  const [errores, setErrores] = useState<Errores>({})
  const [error, setError] = useState<string | null>(null)
  const [cargando, setCargando] = useState(false)

  async function enviar(e: FormEvent) {
    e.preventDefault()
    const encontrados = validar(email, password)
    setErrores(encontrados)
    setError(null)
    if (Object.keys(encontrados).length > 0) return

    setCargando(true)
    try {
      await iniciarSesion(email.trim(), password, recordar)
      navegar('/app', { reemplazar: true })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo iniciar sesión.')
    } finally {
      setCargando(false)
    }
  }

  return (
    <AuthLayout selectorTema={<SelectorTema {...tema} />}>
      <div className="auth-card">
        <p className="auth-card__eyebrow">Bienvenido de nuevo</p>
        <h2 className="auth-card__title">Inicia sesión</h2>
        <p className="auth-card__sub">Accede para guardar tus lugares y recibir alertas.</p>

        <form className="form" onSubmit={enviar} noValidate>
          {aviso && (
            <p className="auth-status auth-status--info" role="status">{aviso}</p>
          )}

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
                autoComplete="current-password"
                placeholder="Tu contraseña"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                aria-invalid={errores.password ? true : undefined}
                aria-describedby={errores.password ? `${passId}-error` : undefined}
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
            {errores.password && <span id={`${passId}-error`} className="field__error">{errores.password}</span>}
          </div>

          <div className="auth-row">
            <label className="check">
              <input
                type="checkbox"
                name="recordar"
                checked={recordar}
                onChange={(e) => setRecordar(e.target.checked)}
              /> Recordarme
            </label>
            <a
              href="/recuperar-contrasena"
              className="auth-link"
              onClick={(e) => {
                e.preventDefault()
                limpiarAviso()
                navegar('/recuperar-contrasena')
              }}
            >
              ¿Olvidaste tu contraseña?
            </a>
          </div>

          {error && (
            <p className="auth-status auth-status--error" role="alert">{error}</p>
          )}

          <button type="submit" className="btn btn--primary btn--block" disabled={cargando} aria-busy={cargando}>
            {cargando ? 'Entrando…' : <>Entrar <ArrowRight size={18} aria-hidden="true" /></>}
          </button>
        </form>

        <p className="auth-alt">
          ¿No tienes cuenta?{' '}
          <a
            href="/registro"
            onClick={(e) => {
              e.preventDefault()
              limpiarAviso()
              navegar('/registro')
            }}
          >
            Crear una cuenta
          </a>
        </p>
      </div>
    </AuthLayout>
  )
}
