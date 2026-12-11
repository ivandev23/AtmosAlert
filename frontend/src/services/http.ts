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

async function leerError(res: Response): Promise<{ mensaje: string; campos: Record<string, string[]> }> {
  const generico = `Error ${res.status} del servidor.`
  try {
    const b = (await res.json()) as { detail?: string; title?: string; errors?: Record<string, string[]> }
    const campos = b.errors ?? {}
    const validaciones = Object.values(campos).flat().join(' ')
    return { mensaje: validaciones || b.detail || b.title || generico, campos }
  } catch {
    return { mensaje: generico, campos: {} }
  }
}

async function enviar(
  path: string,
  init: RequestInit,
  auth: boolean,
  signal?: AbortSignal,
): Promise<Response> {
  const token = auth ? leerSesion()?.token : undefined
  const headers: Record<string, string> = { ...(init.headers as Record<string, string> | undefined) }
  if (token) headers.Authorization = `Bearer ${token}`

  let res: Response
  try {
    res = await fetch(path, { ...init, headers, signal })
  } catch (e) {
    if (e instanceof DOMException && e.name === 'AbortError') throw e
    throw new ApiError('No se pudo conectar con el servidor de AtmosAlert.', 0)
  }

  if (res.status === 401 && token) window.dispatchEvent(new Event(EVENTO_SESION_EXPIRADA))
  if (!res.ok) {
    const { mensaje, campos } = await leerError(res)
    throw new ApiError(mensaje, res.status, campos)
  }
  return res
}

/** Llamada JSON o multipart a la API; agrega el token (si hay sesión) y traduce los errores a ApiError. */
export async function request<T>(path: string, opciones: Opciones = {}): Promise<T> {
  const { method = 'GET', body, signal, auth = true } = opciones
  const esForm = typeof FormData !== 'undefined' && body instanceof FormData

  const headers: Record<string, string> = {}
  if (body !== undefined && !esForm) headers['Content-Type'] = 'application/json'

  const res = await enviar(
    path,
    {
      method,
      headers,
      body: body === undefined ? undefined : esForm ? (body as FormData) : JSON.stringify(body),
    },
    auth,
    signal,
  )
  return (res.status === 204 ? undefined : await res.json()) as T
}

/** Descarga un recurso binario autenticado (p. ej. la foto de perfil en WebP). */
export async function requestBlob(path: string, signal?: AbortSignal): Promise<Blob> {
  const res = await enviar(path, {}, true, signal)
  return res.blob()
}
