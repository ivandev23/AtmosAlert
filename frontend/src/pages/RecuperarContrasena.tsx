import { useId, useState, type FormEvent } from 'react'
import { ArrowLeft, ArrowRight, Eye, EyeOff, KeyRound, LockKeyhole, Mail } from 'lucide-react'
import { AuthLayout } from '../components/layout/AuthLayout'
import { SelectorTema } from '../components/tema/SelectorTema'
import { useTema } from '../hooks/useTema'
import { navegar } from '../lib/router'
import { ApiError } from '../services/api'
import { restablecerContrasena, solicitarRecuperacion } from '../services/authService'

const PASSWORD_MINIMO = 8

type Paso = 'solicitud' | 'restablecer' | 'listo'

interface ErroresSolicitud {
  email?: string
}

interface ErroresRestablecer {
  token?: string
  nuevaPassword?: string
  confirmarPassword?: string
}

function validarEmail(email: string): ErroresSolicitud {
  const errores: ErroresSolicitud = {}
  if (!email.trim()) errores.email = 'Escribe tu correo electrónico.'
  else if (!/^\S+@\S+\.\S+$/.test(email.trim())) errores.email = 'Escribe un correo válido.'
  return errores
}

function validarRestablecimiento(token: string, nueva: string, confirmar: string): ErroresRestablecer {
  const errores: ErroresRestablecer = {}
  const limpio = token.trim()
  if (!limpio) errores.token = 'Escribe el código de recuperación.'
  else if (!/^\d{6}$/.test(limpio)) errores.token = 'El código debe tener 6 dígitos.'

  if (nueva.length < PASSWORD_MINIMO)
    errores.nuevaPassword = `La contraseña debe tener mínimo ${PASSWORD_MINIMO} caracteres.`
  else if (nueva.length > 100)
    errores.nuevaPassword = 'La contraseña no puede superar 100 caracteres.'

  if (confirmar !== nueva) errores.confirmarPassword = 'Las contraseñas no coinciden.'
  return errores
}

export default function RecuperarContrasena() {
  const tema = useTema()
  const emailId = useId()
  const tokenId = useId()
  const passId = useId()
  const confirmarId = useId()

  const [paso, setPaso] = useState<Paso>('solicitud')
  const [email, setEmail] = useState('')
  const [token, setToken] = useState('')
  const [nuevaPassword, setNuevaPassword] = useState('')
  const [confirmarPassword, setConfirmarPassword] = useState('')
  const [verPass, setVerPass] = useState(false)
  const [aviso, setAviso] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [erroresSolicitud, setErroresSolicitud] = useState<ErroresSolicitud>({})
  const [erroresReset, setErroresReset] = useState<ErroresRestablecer>({})
  const [cargando, setCargando] = useState(false)

  async function enviarSolicitud(e: FormEvent) {
    e.preventDefault()
    const encontrados = validarEmail(email)
    setErroresSolicitud(encontrados)
    setError(null)
    if (Object.keys(encontrados).length > 0) return

    setCargando(true)
    try {
      const res = await solicitarRecuperacion(email.trim())
      setEmail((v) => v.trim())
      setAviso(res.mensaje)
      setPaso('restablecer')
    } catch (err) {
      if (err instanceof ApiError && err.campos.email?.[0]) {
        setErroresSolicitud({ email: err.campos.email[0] })
      } else {
        setError(err instanceof Error ? err.message : 'No se pudo enviar la solicitud.')
      }
    } finally {
      setCargando(false)
    }
  }

  async function enviarRestablecimiento(e: FormEvent) {
    e.preventDefault()
    const encontrados = validarRestablecimiento(token, nuevaPassword, confirmarPassword)
    setErroresReset(encontrados)
    setError(null)
    if (Object.keys(encontrados).length > 0) return

    setCargando(true)
    try {
      const res = await restablecerContrasena(email.trim(), token.trim(), nuevaPassword)
      setAviso(res.mensaje)
      setPaso('listo')
    } catch (err) {
      if (err instanceof ApiError) {
        const campos: ErroresRestablecer = {}
        if (err.campos.token?.[0]) campos.token = err.campos.token[0]
        if (err.campos.nuevaPassword?.[0]) campos.nuevaPassword = err.campos.nuevaPassword[0]
        if (Object.keys(campos).length > 0) {
          setErroresReset(campos)
          return
        }
      }
      setError(err instanceof Error ? err.message : 'No se pudo restablecer la contraseña.')
    } finally {
      setCargando(false)
    }
  }

  return (
    <AuthLayout selectorTema={<SelectorTema {...tema} />}>
      <div className="auth-card">
        <p className="auth-card__eyebrow">Recuperación de acceso</p>
        <h2 className="auth-card__title">
          {paso === 'solicitud'
            ? '¿Olvidaste tu contraseña?'
            : paso === 'restablecer'
              ? 'Ingresa el código'
              : 'Contraseña actualizada'}
        </h2>
        <p className="auth-card__sub">
          {paso === 'solicitud'
            ? 'Te enviaremos un código de 6 dígitos válido por 15 minutos.'
            : paso === 'restablecer'
              ? `Revisa la bandeja de ${email} y elige una nueva contraseña.`
              : 'Ya puedes volver a entrar con tu nueva clave.'}
        </p>

        {paso === 'solicitud' && (
          <form className="form" onSubmit={enviarSolicitud} noValidate>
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
                  aria-invalid={erroresSolicitud.email ? true : undefined}
                  aria-describedby={erroresSolicitud.email ? `${emailId}-error` : undefined}
                />
              </div>
              {erroresSolicitud.email && (
                <span id={`${emailId}-error`} className="field__error">{erroresSolicitud.email}</span>
              )}
            </div>

            {error && <p className="auth-status auth-status--error" role="alert">{error}</p>}

            <button type="submit" className="btn btn--primary btn--block" disabled={cargando} aria-busy={cargando}>
              {cargando ? 'Enviando…' : <>Enviar código <ArrowRight size={18} aria-hidden="true" /></>}
            </button>
          </form>
        )}

        {paso === 'restablecer' && (
          <form className="form" onSubmit={enviarRestablecimiento} noValidate>
            {aviso && <p className="auth-status auth-status--info" role="status">{aviso}</p>}

            <div className="field">
              <label htmlFor={tokenId} className="field__label">Código de 6 dígitos</label>
              <div className="field__control">
                <KeyRound size={18} aria-hidden="true" />
                <input
                  id={tokenId}
                  type="text"
                  name="token"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  placeholder="123456"
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                  aria-invalid={erroresReset.token ? true : undefined}
                  aria-describedby={erroresReset.token ? `${tokenId}-error` : undefined}
                />
              </div>
              {erroresReset.token && (
                <span id={`${tokenId}-error`} className="field__error">{erroresReset.token}</span>
              )}
            </div>

            <div className="field">
              <label htmlFor={passId} className="field__label">Nueva contraseña</label>
              <div className="field__control">
                <LockKeyhole size={18} aria-hidden="true" />
                <input
                  id={passId}
                  type={verPass ? 'text' : 'password'}
                  name="nuevaPassword"
                  autoComplete="new-password"
                  placeholder="Mínimo 8 caracteres"
                  value={nuevaPassword}
                  onChange={(e) => setNuevaPassword(e.target.value)}
                  aria-invalid={erroresReset.nuevaPassword ? true : undefined}
                  aria-describedby={erroresReset.nuevaPassword ? `${passId}-error` : undefined}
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
              {erroresReset.nuevaPassword && (
                <span id={`${passId}-error`} className="field__error">{erroresReset.nuevaPassword}</span>
              )}
            </div>

            <div className="field">
              <label htmlFor={confirmarId} className="field__label">Confirmar contraseña</label>
              <div className="field__control">
                <LockKeyhole size={18} aria-hidden="true" />
                <input
                  id={confirmarId}
                  type={verPass ? 'text' : 'password'}
                  name="confirmarPassword"
                  autoComplete="new-password"
                  placeholder="Repite la nueva contraseña"
                  value={confirmarPassword}
                  onChange={(e) => setConfirmarPassword(e.target.value)}
                  aria-invalid={erroresReset.confirmarPassword ? true : undefined}
                  aria-describedby={erroresReset.confirmarPassword ? `${confirmarId}-error` : undefined}
                />
              </div>
              {erroresReset.confirmarPassword && (
                <span id={`${confirmarId}-error`} className="field__error">{erroresReset.confirmarPassword}</span>
              )}
            </div>

            {error && <p className="auth-status auth-status--error" role="alert">{error}</p>}

            <button type="submit" className="btn btn--primary btn--block" disabled={cargando} aria-busy={cargando}>
              {cargando ? 'Actualizando…' : <>Cambiar contraseña <ArrowRight size={18} aria-hidden="true" /></>}
            </button>

            <button
              type="button"
              className="btn btn--soft btn--block"
              disabled={cargando}
              onClick={() => {
                setError(null)
                setErroresReset({})
                setPaso('solicitud')
              }}
            >
              <ArrowLeft size={16} aria-hidden="true" /> Usar otro correo o pedir nuevo código
            </button>
          </form>
        )}

        {paso === 'listo' && (
          <div className="form">
            {aviso && <p className="auth-status" role="status">{aviso}</p>}
            <a
              href="/login"
              className="btn btn--primary btn--block"
              onClick={(e) => {
                e.preventDefault()
                navegar('/login', { reemplazar: true })
              }}
            >
              Ir a iniciar sesión <ArrowRight size={18} aria-hidden="true" />
            </a>
          </div>
        )}

        <p className="auth-alt">
          <a
            href="/login"
            onClick={(e) => {
              e.preventDefault()
              navegar('/login')
            }}
          >
            Volver a iniciar sesión
          </a>
        </p>
      </div>
    </AuthLayout>
  )
}
