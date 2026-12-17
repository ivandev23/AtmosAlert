export type Ruta = '/' | '/login' | '/registro' | '/app'

export const EVENTO_NAV = 'atmos:navegar'

export function comportamientoScroll(): ScrollBehavior {
  return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ? 'auto'
    : 'smooth'
}

/** Desplaza al principio de un contenedor con scroll o a la sección indicada. */
export function desplazarAlInicio(contenedor?: HTMLElement | null, selectorDestino = '#inicio') {
  const behavior = comportamientoScroll()
  if (contenedor) {
    if (typeof contenedor.scrollTo === 'function') {
      contenedor.scrollTo({ top: 0, behavior })
    } else {
      contenedor.scrollTop = 0
    }
    if (window.scrollY > 0) window.scrollTo?.({ top: 0, behavior })
    return
  }

  const destino = document.querySelector(selectorDestino)
  if (destino && typeof destino.scrollIntoView === 'function') {
    destino.scrollIntoView({ behavior, block: 'start' })
    return
  }

  window.scrollTo?.({ top: 0, behavior })
}

export function navegar(path: string, opciones: { reemplazar?: boolean } = {}) {
  if (window.location.pathname === path) return
  if (opciones.reemplazar) window.history.replaceState({}, '', path)
  else window.history.pushState({}, '', path)
  window.dispatchEvent(new Event(EVENTO_NAV))
  window.scrollTo({ top: 0 })
}

/** Va al inicio (si hace falta) y se desplaza a una sección, p. ej. "#mejor-dia". */
export function irASeccion(hash: string) {
  const ir = () => {
    const destino = document.querySelector(hash)
    if (destino && typeof destino.scrollIntoView === 'function') {
      destino.scrollIntoView({ behavior: comportamientoScroll(), block: 'start' })
    }
  }
  if (window.location.pathname !== '/') {
    navegar('/')
    setTimeout(ir, 80)
  } else {
    ir()
  }
}
