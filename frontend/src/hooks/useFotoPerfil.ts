import { useEffect, useState } from 'react'
import { descargarFoto } from '../services/perfilService'

/** Descarga el avatar del usuario cuando hay `version` y revoca su Object URL al cambiar o desmontar. */
export function useFotoPerfil(version?: string | null): string | null {
  const [estado, setEstado] = useState<{ version: string; url: string } | null>(null)

  useEffect(() => {
    if (!version) return

    const ctrl = new AbortController()
    let urlCreada: string | null = null

    descargarFoto(ctrl.signal)
      .then((blob) => {
        const url = URL.createObjectURL(blob)
        if (ctrl.signal.aborted) {
          URL.revokeObjectURL(url)
          return
        }
        urlCreada = url
        setEstado({ version, url })
      })
      .catch(() => {
        /* 404, red o abortado: el Avatar mostrará las iniciales */
      })

    return () => {
      ctrl.abort()
      if (urlCreada) URL.revokeObjectURL(urlCreada)
    }
  }, [version])

  return version && estado?.version === version ? estado.url : null
}
