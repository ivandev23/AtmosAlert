import type { Usuario } from '../types'
import { request } from './http'
import { borrarSesion, guardarSesion, type Sesion } from './sesion'

export const registro = (email: string, password: string) =>
  request<Usuario>('/api/auth/registro', { method: 'POST', body: { email, password }, auth: false })

export async function login(email: string, password: string, recordar: boolean): Promise<Sesion> {
  const sesion = await request<Sesion>('/api/auth/login', {
    method: 'POST',
    body: { email, password },
    auth: false,
  })
  guardarSesion(sesion, recordar)
  return sesion
}

export const yo = (signal?: AbortSignal) => request<Usuario>('/api/auth/yo', { signal })

export const logout = borrarSesion
