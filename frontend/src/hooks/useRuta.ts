import { useSyncExternalStore } from 'react'
import { EVENTO_NAV, type Ruta } from '../lib/router'

function suscribir(cb: () => void) {
  window.addEventListener('popstate', cb)
  window.addEventListener(EVENTO_NAV, cb)
  return () => {
    window.removeEventListener('popstate', cb)
    window.removeEventListener(EVENTO_NAV, cb)
  }
}

export function useRuta(): Ruta {
  const path = useSyncExternalStore(suscribir, () => window.location.pathname)
  if (
    path === '/login' ||
    path === '/registro' ||
    path === '/recuperar-contrasena' ||
    path === '/app' ||
    path === '/noticias'
  ) {
    return path
  }
  return '/'
}
