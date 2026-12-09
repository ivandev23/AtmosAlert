import { useId, useState } from 'react'
import { ArrowRight, Eye, EyeOff, LockKeyhole, Mail } from 'lucide-react'
import { AuthLayout } from '../components/layout/AuthLayout'
import { navegar } from '../lib/router'

export default function Login() {
  const emailId = useId()
  const passId = useId()
  const [verPass, setVerPass] = useState(false)
  const [enviado, setEnviado] = useState(false)

  return (
    <AuthLayout>
      <div className="auth-card">
        <p className="auth-card__eyebrow">Bienvenido de nuevo</p>
        <h2 className="auth-card__title">Inicia sesión</h2>
        <p className="auth-card__sub">Accede para guardar tus lugares y recibir alertas.</p>

        <form
          className="form"
          onSubmit={(e) => {
            e.preventDefault()
            setEnviado(true)
          }}
        >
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
                required
              />
            </div>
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
                required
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
          </div>

          <div className="auth-row">
            <label className="check">
              <input type="checkbox" name="recordar" /> Recordarme
            </label>
            <a
              href="#"
              className="auth-link"
              onClick={(e) => e.preventDefault()}
            >
              ¿Olvidaste tu contraseña?
            </a>
          </div>

          <button type="submit" className="btn btn--primary btn--block">
            Entrar <ArrowRight size={18} aria-hidden="true" />
          </button>

          {enviado && (
            <p className="auth-status" role="status">
              Demo: aquí se conectará el inicio de sesión.
            </p>
          )}
        </form>

        <p className="auth-alt">
          ¿No tienes cuenta?{' '}
          <a
            href="/registro"
            onClick={(e) => {
              e.preventDefault()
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
