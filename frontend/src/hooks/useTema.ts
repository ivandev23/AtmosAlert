import { useLayoutEffect, useState, useSyncExternalStore } from 'react'

export type PreferenciaTema = 'claro' | 'oscuro' | 'sistema'
const clave = 'atmos.tema'
const consulta = '(prefers-color-scheme: dark)'

function leerPreferencia(): PreferenciaTema {
  try {
    const valor = localStorage.getItem(clave)
    if (valor === 'claro' || valor === 'oscuro') return valor
  } catch {
    // El navegador puede restringir el almacenamiento en sesiones privadas.
  }
  return 'sistema'
}

function observarSistema(actualizar: () => void) {
  const medio = window.matchMedia?.(consulta)
  medio?.addEventListener?.('change', actualizar)
  return () => medio?.removeEventListener?.('change', actualizar)
}

function prefiereOscuro() {
  return window.matchMedia?.(consulta).matches ?? false
}

/** Solo Home e inicio de sesión montan este hook. Los diálogos también heredan el tema. */
export function useTema() {
  const [preferencia, guardar] = useState(leerPreferencia)
  const sistemaOscuro = useSyncExternalStore(observarSistema, prefiereOscuro)
  const oscuro = preferencia === 'oscuro' || (preferencia === 'sistema' && sistemaOscuro)

  useLayoutEffect(() => {
    const raiz = document.documentElement
    raiz.dataset.theme = oscuro ? 'dark' : 'light'
    return () => { delete raiz.dataset.theme }
  }, [oscuro])

  function elegir(valor: PreferenciaTema) {
    guardar(valor)
    try {
      localStorage.setItem(clave, valor)
    } catch {
      // La elección sigue disponible en esta vista aunque no se pueda persistir.
    }
  }

  return { preferencia, elegir, oscuro }
}
