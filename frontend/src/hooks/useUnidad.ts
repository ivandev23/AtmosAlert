import { useContext } from 'react'
import { AuthContext } from '../context/authContext'
import type { Unidad } from '../types'

/** Unidad preferida del usuario autenticado ('C' sin sesión o fuera de <AuthProvider>). */
export function useUnidad(): Unidad {
  const ctx = useContext(AuthContext)
  return ctx?.usuario?.unidadTemperatura === 'F' ? 'F' : 'C'
}
