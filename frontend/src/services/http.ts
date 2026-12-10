import { ApiError } from './api'
import { leerSesion } from './sesion'

/** Se emite cuando el servidor responde 401 a una llamada que llevaba token. */
export const EVENTO_SESION_EXPIRADA = 'atmos:sesion-expirada'

interface Opciones {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE'
  body?: unknown
  signal?: AbortSignal
  /** false para login/registro: no se envía token y un 401 no cuenta como sesión vencida. */
  auth?: boolean
}

async function mensajeDeError(res: Response): Promise<string> {
  const generico = `Error ${res.status} del servidor.`
  try {
    const b = (await res.json()) as { detail?: string; title?: string; errors?: Record<string, string[]> }
    const validaciones = Object.values(b.errors ?? {}).flat().join(' ')
    return validaciones || b.detail || b.title || generico
  } catch {
    return generico
  }
}

/** Llamada JSON a la API; agrega el token (si hay sesión) y traduce los errores a ApiError. */
export async function request<T>(path: string, opciones: Opciones = {}): Promise<T> {
  const { method = 'GET', body, signal, auth = true } = opciones
  const token = auth ? leerSesion()?.token : undefined

  const headers: Record<string, string> = {}
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  if (token) headers.Authorization = `Bearer ${token}`

  let res: Response
  try {
    res = await fetch(path, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal,
    })
  } catch (e) {
    if (e instanceof DOMException && e.name === 'AbortError') throw e
    throw new ApiError('No se pudo conectar con el servidor de AtmosAlert.', 0)
  }

  if (res.status === 401 && token) window.dispatchEvent(new Event(EVENTO_SESION_EXPIRADA))
  if (!res.ok) throw new ApiError(await mensajeDeError(res), res.status)
  return (res.status === 204 ? undefined : await res.json()) as T
}
