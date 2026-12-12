import type { Usuario } from '../types'

export interface Sesion {
  token: string
  expiraEn: string
  usuario: Usuario
}

const CLAVE = 'atmosalert.sesion'

function almacenes(): Storage[] {
  try {
    return [window.localStorage, window.sessionStorage]
  } catch {
    return [] // almacenamiento bloqueado (modo privado, políticas del navegador)
  }
}

function esValida(s: unknown): s is Sesion {
  if (typeof s !== 'object' || s === null) return false
  const { token, expiraEn, usuario } = s as Partial<Sesion>
  return (
    typeof token === 'string' &&
    typeof usuario?.email === 'string' &&
    typeof expiraEn === 'string' &&
    Date.parse(expiraEn) > Date.now()
  )
}

/** Devuelve la sesión guardada si existe y no ha vencido; si venció, la borra. */
export function leerSesion(): Sesion | null {
  for (const almacen of almacenes()) {
    try {
      const raw = almacen.getItem(CLAVE)
      if (!raw) continue
      const sesion: unknown = JSON.parse(raw)
      if (esValida(sesion)) return sesion
      almacen.removeItem(CLAVE)
    } catch {
      almacen.removeItem(CLAVE)
    }
  }
  return null
}

/** "Recordarme" -> localStorage (sobrevive al cerrar el navegador); si no -> sessionStorage (solo esta pestaña). */
export function guardarSesion(sesion: Sesion, recordar: boolean) {
  borrarSesion()
  const [persistente, deSesion] = almacenes()
  try {
    ;(recordar ? persistente : deSesion)?.setItem(CLAVE, JSON.stringify(sesion))
  } catch {
    /* sin almacenamiento: la sesión vive solo en memoria hasta recargar */
  }
}

export function borrarSesion() {
  for (const almacen of almacenes()) almacen.removeItem(CLAVE)
}

/** Actualiza los datos del usuario conservando el almacén original (localStorage o sessionStorage). */
export function actualizarUsuarioSesion(usuario: Usuario) {
  for (const almacen of almacenes()) {
    try {
      const raw = almacen.getItem(CLAVE)
      if (!raw) continue
      const sesion: unknown = JSON.parse(raw)
      if (!esValida(sesion)) continue
      almacen.setItem(CLAVE, JSON.stringify({ ...sesion, usuario }))
      return
    } catch {
      /* almacenamiento no disponible o corrupto */
    }
  }
}
