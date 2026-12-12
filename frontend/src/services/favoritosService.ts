import type { Favorito, LimiteActividad, ListaFavoritos } from '../types'
import { request } from './http'

export type DatosFavorito = Omit<Favorito, 'id'>

export const listarFavoritos = (signal?: AbortSignal) =>
  request<ListaFavoritos>('/api/favoritos', { signal })

export const crearFavorito = (datos: DatosFavorito) =>
  request<Favorito>('/api/favoritos', { method: 'POST', body: datos })

export const editarFavorito = (id: string, datos: DatosFavorito) =>
  request<Favorito>(`/api/favoritos/${id}`, { method: 'PUT', body: datos })

export const borrarFavorito = (id: string) =>
  request<void>(`/api/favoritos/${id}`, { method: 'DELETE' })

export const getActividades = (signal?: AbortSignal) =>
  request<LimiteActividad[]>('/api/actividades', { signal, auth: false })
