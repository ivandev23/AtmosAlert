import { afterEach, describe, expect, it } from 'vitest'
import { actualizarUsuarioSesion, borrarSesion, guardarSesion, leerSesion } from './sesion'

describe('sesion', () => {
  afterEach(() => {
    borrarSesion()
  })

  const base = {
    token: 't1',
    expiraEn: new Date(Date.now() + 60_000).toISOString(),
    usuario: { id: '1', email: 'a@b.co', creadoEn: '2026-12-01T00:00:00Z', nombre: null },
  }

  it.each([true, false])('actualizarUsuarioSesion conserva el almacén original (recordar=%s)', (recordar) => {
    guardarSesion(base, recordar)
    const actualizado = { ...base.usuario, nombre: 'Ana Ruiz', unidadTemperatura: 'F' as const }

    actualizarUsuarioSesion(actualizado)

    const destino = recordar ? window.localStorage : window.sessionStorage
    const otro = recordar ? window.sessionStorage : window.localStorage
    expect(destino.getItem('atmosalert.sesion')).not.toBeNull()
    expect(otro.getItem('atmosalert.sesion')).toBeNull()
    expect(leerSesion()?.usuario).toEqual(actualizado)
  })
})
