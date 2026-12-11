/** Obtiene 1 o 2 iniciales desde el nombre visible, o del correo si no hay nombre. */
export function iniciales(nombre: string | null | undefined, email: string): string {
  const partes = (nombre ?? '').trim().split(/\s+/).filter(Boolean)
  if (partes.length >= 2) {
    return `${partes[0].charAt(0)}${partes[partes.length - 1].charAt(0)}`.toUpperCase()
  }
  if (partes.length === 1) {
    return partes[0].charAt(0).toUpperCase()
  }
  return email.trim().charAt(0).toUpperCase() || '?'
}
