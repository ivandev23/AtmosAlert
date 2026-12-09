import { useId, useState } from 'react'
import { ArrowRight, Eye, EyeOff, LockKeyhole, Mail, UserRound } from 'lucide-react'
import { AuthLayout } from '../components/layout/AuthLayout'
import { navegar } from '../lib/router'

export default function Register() {
  const nombreId = useId()
  const emailId = useId()
  const passId = useId()
  const [verPass, setVerPass] = useState(false)
  const [enviado, setEnviado] = useState(false)

  return (
    <AuthLayout>
      <div className="auth-card">
        <p className="auth-card__eyebrow">Únete gratis</p>
        <h2 className="auth-card__title">Crea tu cuenta</h2>
        <p className="auth-card__sub">Personaliza tu experiencia y no pierdas de vista el clima.</p>

        <form
          className="form"
          onSubmit={(e) => {
            e.preventDefault()
            setEnviado(true)
          }}
        >
          <div className="field">
            <label htmlFor={nombreId} className="field__label">Nombre</label>
            <div className="field__control">
              <UserRound size={18} aria-hidden="true" />
              <input
                id={nombreId}
                type="text"
                name="nombre"
                autoComplete="name"
                placeholder="Tu nombre"
                required
              />
            </div>
          </div>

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
                autoComplete="new-password"
                placeholder="Crea una contraseña"
                minLength={8}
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
            <span className="field__hint">Mínimo 8 caracteres.</span>
          </div>

          <label className="auth-terms">
            <input type="checkbox" name="terminos" required />
            <span>
              Acepto los <a href="#" onClick={(e) => e.preventDefault()}>términos</a> y la{' '}
              <a href="#" onClick={(e) => e.preventDefault()}>política de privacidad</a>.
            </span>
          </label>

          <button type="submit" className="btn btn--primary btn--block">
            Crear cuenta <ArrowRight size={18} aria-hidden="true" />
          </button>

          {enviado && (
            <p className="auth-status" role="status">
              Demo: aquí se conectará el registro de la cuenta.
            </p>
          )}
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
