import { createContext } from 'react'
import type { Usuario } from '../types'

export interface AuthContextValue {
  usuario: Usuario | null
  autenticada: boolean
  /** Mensaje para mostrar en /login (p. ej. "Tu sesión expiró"). */
  aviso: string | null
  limpiarAviso: () => void
  iniciarSesion: (email: string, password: string, recordar: boolean) => Promise<void>
  registrar: (email: string, password: string) => Promise<void>
  cerrarSesion: () => void
  actualizarUsuario: (usuario: Usuario) => void
}

export const AuthContext = createContext<AuthContextValue | null>(null)
