import type { Unidad, Usuario } from '../types'
import { request, requestBlob } from './http'

export interface DatosPerfil {
  nombre: string | null
  email: string
  unidadTemperatura: Unidad
  passwordActual?: string
}

export const obtenerPerfil = (signal?: AbortSignal) => request<Usuario>('/api/perfil', { signal })

export const guardarPerfil = (datos: DatosPerfil) =>
  request<Usuario>('/api/perfil', { method: 'PUT', body: datos })

export function subirFoto(blob: Blob): Promise<Usuario> {
  const fd = new FormData()
  fd.append('foto', blob, 'avatar.webp')
  return request<Usuario>('/api/perfil/foto', { method: 'POST', body: fd })
}

export const eliminarFoto = () => request<void>('/api/perfil/foto', { method: 'DELETE' })

export const descargarFoto = (signal?: AbortSignal) => requestBlob('/api/perfil/foto', signal)
