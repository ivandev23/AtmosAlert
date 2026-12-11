import { useState } from 'react'
import type { Usuario } from '../../types'
import { useFotoPerfil } from '../../hooks/useFotoPerfil'
import { iniciales } from '../../lib/iniciales'

interface Props {
  usuario: Pick<Usuario, 'email' | 'nombre' | 'fotoVersion'>
  tamano?: number
  className?: string
  alt?: string
}

/** Avatar circular: muestra la foto de perfil o cae a las iniciales del usuario. */
export function Avatar({ usuario, tamano = 40, className, alt = '' }: Props) {
  const url = useFotoPerfil(usuario.fotoVersion)
  const [fallida, setFallida] = useState<string | null>(null)
  const mostrarImg = url !== null && fallida !== url

  return (
    <span
      className={className ? `avatar ${className}` : 'avatar'}
      style={{
        width: tamano,
        height: tamano,
        fontSize: Math.max(12, Math.round(tamano * 0.38)),
      }}
    >
      {mostrarImg ? (
        <img src={url} alt={alt} onError={() => setFallida(url)} />
      ) : (
        <span aria-hidden={alt === '' ? true : undefined}>{iniciales(usuario.nombre, usuario.email)}</span>
      )}
    </span>
  )
}
