import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'

vi.mock('../map/MapaClima', () => ({
  default: () => <div>Mapa</div>,
}))
import { AuthContext, type AuthContextValue } from '../../context/authContext'
import * as api from '../../services/api'
import * as favoritosService from '../../services/favoritosService'
import * as http from '../../services/http'
import type { Favorito, RespuestaMejorDia } from '../../types'
import Home from '../../pages/Home'
import AppShell from '../../pages/AppShell'
import { BestDay } from './BestDay'

const MEJOR_RESPUESTA: RespuestaMejorDia = {
  actividad: 'correr',
  estadoAlertas: 'sin_cobertura',
  mejorFecha: '2026-12-12',
  dias: [
    {
      fecha: '2026-12-12',
      puntaje: 95,
      recomendacion: 'conviene',
      etiqueta: 'Conviene',
      hayAlerta: false,
      motivo: 'Condiciones ideales.',
      codigoClima: 1,
      probabilidadLluvia: 5,
      limiteLluvia: 30,
      temperaturaMin: 12,
      temperaturaMax: 21,
      limiteTemperaturaMin: 8,
      limiteTemperaturaMax: 24,
      detalle: { lluvia: 100, temperatura: 100, viento: 90, uv: 90 },
    },
  ],
}

const FAV_SOLO_PICNIC: Favorito = {
  id: 'fav-picnic',
  nombre: 'Mirador Sur',
  latitud: 4.6,
  longitud: -74.08,
  actividades: [
    { actividad: 'picnic', lluviaMaximaPct: 15, vientoMaximoKmh: 20, temperaturaMinimaC: 16, temperaturaMaximaC: 30, uvMaximo: 7 },
    { actividad: 'playa', lluviaMaximaPct: 15, vientoMaximoKmh: 25, temperaturaMinimaC: 22, temperaturaMaximaC: 34, uvMaximo: 9 },
  ],
}

const AUTH_MOCK: AuthContextValue = {
  usuario: { id: 'u1', email: 'ana@x.co', creadoEn: '2026-12-01T00:00:00Z', nombre: 'Ana', unidadTemperatura: 'C' },
  autenticada: true,
  aviso: null,
  limpiarAviso: vi.fn(),
  iniciarSesion: vi.fn(),
  registrar: vi.fn(),
  cerrarSesion: vi.fn(),
  actualizarUsuario: vi.fn(),
}

function stubPublicApi() {
  vi.spyOn(api, 'getPronostico').mockResolvedValue({
    zonaHoraria: 'America/Bogota',
    actual: { actualizado: '2026-12-11T12:00', temperatura: 20, sensacionTermica: 20, humedad: 50, vientoKmh: 10, codigoClima: 1 },
    dias: [{ fecha: '2026-12-12', codigoClima: 1, maxima: 21, minima: 12, probabilidadLluvia: 5, vientoMaxKmh: 10, uv: 4 }],
  })
  vi.spyOn(api, 'getLluvia').mockResolvedValue({
    fuente: 'mock', zonaHoraria: 'America/Bogota', actualizado: '2026-12-11T12:00',
    ahora: { probabilidadLluvia: 0, precipitacionMm: 0 }, horas: [], dias: [],
  })
  vi.spyOn(api, 'getAlertas').mockResolvedValue({ estado: 'sin_cobertura', alertas: [] })
  vi.spyOn(api, 'getAlertasDestacadas').mockResolvedValue({ estado: 'ok', alertas: [] })
  vi.spyOn(api, 'getNoticias').mockResolvedValue({
    estado: 'ok',
    noticias: [],
    total: 0,
    pagina: 1,
    limite: 12,
    fuentesDisponibles: [],
    temasDisponibles: [],
  })
  vi.spyOn(api, 'getMejorDia').mockResolvedValue(MEJOR_RESPUESTA)
}

describe('BestDay y selector de favoritos', () => {
  beforeEach(() => {
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    )
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    )
  })

  afterEach(() => {
    vi.useRealTimers()
    cleanup()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('filtra las pestañas cuando recibe actividades específicas', () => {
    render(
      <BestDay
        ubicacion={{ id: '1', nombre: 'Parque', lat: 4.6, lon: -74.0 }}
        actividad="picnic"
        actividades={['picnic', 'playa']}
        onActividad={vi.fn()}
        estado={{ status: 'ready', data: MEJOR_RESPUESTA }}
        onRetry={vi.fn()}
      />,
    )

    const tabs = screen.getAllByRole('tab')
    expect(tabs.map((t) => t.textContent)).toEqual(['Picnic', 'Playa'])
  })

  it('la página pública no muestra selector de lugares favoritos', async () => {
    stubPublicApi()
    render(
      <AuthContext value={{ ...AUTH_MOCK, usuario: null, autenticada: false }}>
        <Home />
      </AuthContext>,
    )

    expect(screen.queryByLabelText(/lugar a evaluar/i)).toBeNull()
  })

  it('al elegir un favorito en AppShell filtra actividades, ajusta actividad activa y llama su ruta', async () => {
    stubPublicApi()
    vi.spyOn(favoritosService, 'listarFavoritos').mockResolvedValue({ maximo: 10, favoritos: [FAV_SOLO_PICNIC] })
    const reqSpy = vi.spyOn(http, 'request').mockResolvedValue({ ...MEJOR_RESPUESTA, actividad: 'picnic' })

    render(
      <AuthContext value={AUTH_MOCK}>
        <AppShell />
      </AuthContext>,
    )

    fireEvent.click(screen.getByRole('button', { name: 'Mejor día' }))

    const select = await screen.findByLabelText(/lugar a evaluar/i)
    await screen.findByRole('option', { name: 'Mirador Sur' })
    expect((select as HTMLSelectElement).value).toBe('')

    fireEvent.change(select, { target: { value: 'fav-picnic' } })

    await waitFor(() => {
      const tabs = screen.getAllByRole('tab')
      expect(tabs.map((t) => t.textContent)).toEqual(['Picnic', 'Playa'])
    })
    expect(reqSpy).toHaveBeenCalledWith(
      '/api/favoritos/fav-picnic/mejor-dia?actividad=picnic&unidad=c',
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    )
  })

  it('Ver mejor día desde Favoritos abre la vista con ese favorito y si fue borrado (404) vuelve a Lugar actual', async () => {
    stubPublicApi()
    vi.spyOn(favoritosService, 'getActividades').mockResolvedValue(FAV_SOLO_PICNIC.actividades)
    const listarSpy = vi
      .spyOn(favoritosService, 'listarFavoritos')
      .mockResolvedValue({ maximo: 10, favoritos: [FAV_SOLO_PICNIC] })
    vi.spyOn(http, 'request').mockRejectedValue(new api.ApiError('No encontrado', 404))

    render(
      <AuthContext value={AUTH_MOCK}>
        <AppShell />
      </AuthContext>,
    )

    fireEvent.click(screen.getByRole('button', { name: 'Favoritos' }))
    const verBtn = await screen.findByRole('button', { name: /ver mejor día/i })
    fireEvent.click(verBtn)

    await waitFor(() => expect(screen.getByText(/este lugar ya no existe/i)).toBeTruthy())
    const select = screen.getByLabelText(/lugar a evaluar/i) as HTMLSelectElement
    expect(select.value).toBe('')
    expect(listarSpy.mock.calls.length).toBeGreaterThanOrEqual(2)
  })

  it('al cambiar Lugar a evaluar por un favorito lluvioso, cambia el fondo del cielo', async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-11T17:00:00Z') })
    stubPublicApi()
    vi.spyOn(favoritosService, 'listarFavoritos').mockResolvedValue({ maximo: 10, favoritos: [FAV_SOLO_PICNIC] })
    const reqSpy = vi.spyOn(http, 'request').mockResolvedValue({
      ...MEJOR_RESPUESTA,
      actividad: 'picnic',
      dias: [{ ...MEJOR_RESPUESTA.dias[0], codigoClima: 63, probabilidadLluvia: 85 }],
    })

    render(
      <AuthContext value={AUTH_MOCK}>
        <AppShell />
      </AuthContext>,
    )

    fireEvent.click(screen.getByRole('button', { name: 'Mejor día' }))

    await waitFor(() => expect(document.querySelector('.sky__sun')).not.toBeNull())

    const select = await screen.findByLabelText(/lugar a evaluar/i)
    await screen.findByRole('option', { name: 'Mirador Sur' })
    fireEvent.change(select, { target: { value: 'fav-picnic' } })

    await waitFor(() => {
      expect(reqSpy).toHaveBeenCalled()
      expect(document.querySelector('.drop')).not.toBeNull()
      expect(document.querySelector('.sky__sun')).toBeNull()
    })
  })
})
