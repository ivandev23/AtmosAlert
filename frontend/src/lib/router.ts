export type Ruta = '/' | '/login' | '/registro' | '/recuperar-contrasena' | '/app' | '/noticias'

export const EVENTO_NAV = 'atmos:navegar'

export function navegar(path: string, opciones: { reemplazar?: boolean } = {}) {
  const actual = `${window.location.pathname}${window.location.search}`
  if (actual === path) return
  if (opciones.reemplazar) window.history.replaceState({}, '', path)
  else window.history.pushState({}, '', path)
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
