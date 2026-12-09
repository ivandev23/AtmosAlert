export type Ruta = '/' | '/login' | '/registro' | '/app'

export const EVENTO_NAV = 'atmos:navegar'

export function navegar(path: string) {
  if (window.location.pathname === path) return
  window.history.pushState({}, '', path)
  window.dispatchEvent(new Event(EVENTO_NAV))
  window.scrollTo({ top: 0 })
}

/** Va al inicio (si hace falta) y se desplaza a una sección, p. ej. "#mejor-dia". */
export function irASeccion(hash: string) {
  const ir = () => document.querySelector(hash)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  if (window.location.pathname !== '/') {
    navegar('/')
    setTimeout(ir, 80)
  } else {
    ir()
  }
}
