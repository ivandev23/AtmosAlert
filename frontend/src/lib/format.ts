/** Las fechas "YYYY-MM-DD" se interpretan como fecha local (sin desfase de huso). */
export function parseFecha(fecha: string): Date {
  const [y, m, d] = fecha.split('-').map(Number)
  return new Date(y, m - 1, d)
}

const diaCorto = new Intl.DateTimeFormat('es', { weekday: 'short' })
const diaLargo = new Intl.DateTimeFormat('es', { weekday: 'long', day: 'numeric', month: 'long' })
const hora = new Intl.DateTimeFormat('es', { hour: '2-digit', minute: '2-digit' })
const diaHora = new Intl.DateTimeFormat('es', { weekday: 'short', hour: '2-digit', minute: '2-digit' })

export const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
export const diaCortoDe = (f: string) => cap(diaCorto.format(parseFecha(f)).replace('.', ''))
export const diaLargoDe = (f: string) => cap(diaLargo.format(parseFecha(f)))
export const numeroDia = (f: string) => String(parseFecha(f).getDate())

/** "2026-12-08T22:15" (hora local del lugar) -> "22:15". */
export const horaLocal = (iso: string) => iso.slice(11, 16)

export const horaDe = (iso: string) => hora.format(new Date(iso))
export const diaHoraDe = (iso: string) => cap(diaHora.format(new Date(iso)).replace('.', ''))
