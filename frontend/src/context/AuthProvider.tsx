import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { login, logout, registro, yo } from '../services/authService'
import { EVENTO_SESION_EXPIRADA } from '../services/http'
import { leerSesion, type Sesion } from '../services/sesion'
import { AuthContext, type AuthContextValue } from './authContext'

export function AuthProvider({ children }: { children: ReactNode }) {
  const [sesion, setSesion] = useState<Sesion | null>(() => leerSesion())
  const [aviso, setAviso] = useState<string | null>(null)

  const cerrarSesion = useCallback(() => {
    logout()
    setSesion(null)
  }, [])

  const expirar = useCallback(() => {
    logout()
    setSesion(null)
    setAviso('Tu sesión expiró. Inicia sesión de nuevo.') // App redirige a /login si estaba en una ruta protegida
  }, [])

  // El servidor respondió 401 a una llamada con token (vencido, inválido o cuenta borrada).
  useEffect(() => {
    window.addEventListener(EVENTO_SESION_EXPIRADA, expirar)
    return () => window.removeEventListener(EVENTO_SESION_EXPIRADA, expirar)
  }, [expirar])

  // Y si el token vence con la pestaña abierta, se cierra justo a su hora.
  const expiraEn = sesion?.expiraEn
  useEffect(() => {
    if (!expiraEn) return
    const temporizador = setTimeout(expirar, Math.max(Date.parse(expiraEn) - Date.now(), 0))
    return () => clearTimeout(temporizador)
  }, [expiraEn, expirar])

  // Al abrir la app con una sesión guardada, se confirma con el servidor (GET /api/auth/yo).
  useEffect(() => {
    if (!leerSesion()) return
    const ctrl = new AbortController()
    yo(ctrl.signal)
      .then((usuario) => setSesion((s) => (s ? { ...s, usuario } : s)))
      .catch(() => {
        /* un 401 ya lo gestiona EVENTO_SESION_EXPIRADA; otros errores no cierran la sesión */
      })
    return () => ctrl.abort()
  }, [])

  const iniciarSesion = useCallback(async (email: string, password: string, recordar: boolean) => {
    const nueva = await login(email, password, recordar)
    setAviso(null)
    setSesion(nueva)
  }, [])

  const registrar = useCallback(
    async (email: string, password: string) => {
      await registro(email, password)
      await iniciarSesion(email, password, false)
    },
    [iniciarSesion],
  )

  const valor = useMemo<AuthContextValue>(
    () => ({
      usuario: sesion?.usuario ?? null,
      autenticada: sesion !== null,
      aviso,
      limpiarAviso: () => setAviso(null),
      iniciarSesion,
      registrar,
      cerrarSesion,
    }),
    [sesion, aviso, iniciarSesion, registrar, cerrarSesion],
  )

  return <AuthContext value={valor}>{children}</AuthContext>
}
