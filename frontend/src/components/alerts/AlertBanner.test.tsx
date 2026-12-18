import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import type { Alerta } from '../../types'
import { AlertBanner } from './AlertBanner'

beforeEach(() => {
  // jsdom no incluye showModal/close nativamente en HTMLDialogElement
  HTMLDialogElement.prototype.showModal = vi.fn(function (this: HTMLDialogElement) {
    this.setAttribute('open', '')
  })
  HTMLDialogElement.prototype.close = vi.fn(function (this: HTMLDialogElement) {
    this.removeAttribute('open')
  })
})

afterEach(() => cleanup())

const alertaEjemplo: Alerta = {
  evento: 'Vigilancia de inundaciones',
  severidad: 'Severa',
  titular: 'Vigilancia de inundaciones vigente desde el 14 dic, 01:32 hasta el 15 dic, 19:00.',
  zona: 'Sumter; Pinellas',
  inicio: '2026-12-14T06:32:00Z',
  expira: '2026-12-16T00:00:00Z',
  fuente: 'NWS',
  categoria: 'inundacion',
  descripcion: 'Existen condiciones favorables para desbordamientos en zonas bajas.',
  recomendacion: 'Nunca cruces calles ni corrientes de agua a pie o en vehículo.',
}

describe('AlertBanner · alertas en español y ventana de detalle', () => {
  it('muestra evento, severidad y titular en español y abre modal con imagen de referencia y cómo cuidarse', () => {
    render(
      <AlertBanner
        estado={{ status: 'ready', data: { estado: 'ok', alertas: [alertaEjemplo] } }}
        onRetry={vi.fn()}
      />,
    )

    expect(screen.getByText('Vigilancia de inundaciones')).not.toBeNull()
    expect(screen.getByText(/Severidad Severa/i)).not.toBeNull()
    expect(screen.queryByRole('heading', { name: 'Vigilancia de inundaciones', level: 2 })).not.toBeNull()

    const boton = screen.getByRole('button', { name: /Ver explicación y precauciones de Vigilancia de inundaciones/i })
    fireEvent.click(boton)

    expect(screen.getByRole('img', { name: /Ilustración de referencia: inundación/i })).not.toBeNull()
    expect(screen.getByText(/Qué está ocurriendo/i)).not.toBeNull()
    expect(screen.getByText(/Existen condiciones favorables para desbordamientos/i)).not.toBeNull()
    expect(screen.getByText(/Cómo evitar el problema/i)).not.toBeNull()
    expect(screen.getByText(/Nunca cruces calles ni corrientes de agua/i)).not.toBeNull()

    fireEvent.click(screen.getByRole('button', { name: /Cerrar/i }))
    expect(screen.queryByText(/Cómo evitar el problema/i)).toBeNull()
  })

  it('muestra aviso claro cuando el proveedor de alertas falla (nunca finge que no hay alertas)', () => {
    const reintentar = vi.fn()
    render(
      <AlertBanner
        estado={{ status: 'ready', data: { estado: 'no_disponible', alertas: [] } }}
        onRetry={reintentar}
      />,
    )

    expect(screen.getByText(/No se pudieron consultar las alertas/i)).not.toBeNull()
    expect(screen.queryByText(/Sin alertas vigentes/i)).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: /Reintentar/i }))
    expect(reintentar).toHaveBeenCalledOnce()
  })

  it('muestra urgencia, certeza, diferencia Vigilancia/Aviso, etiqueta automática y alterna español ↔ inglés', () => {
    const bilingue: Alerta = {
      id: 'nws-tor-1',
      evento: 'Vigilancia de tornado',
      eventoOriginal: 'Tornado Watch',
      tipo: 'vigilancia',
      severidad: 'Extrema',
      urgencia: 'Inmediata',
      certeza: 'Posible',
      titular: 'Vigilancia de tornado vigente',
      titularOriginal: 'Tornado Watch issued',
      zona: 'Sedgwick, KS',
      inicio: '2026-12-14T06:32:00Z',
      expira: '2026-12-16T00:00:00Z',
      zonaHorariaNws: 'UTC-06:00',
      fuente: 'NWS',
      categoria: 'tornado',
      descripcion: 'Las condiciones permiten la formación de tornados.',
      descripcionOriginal: 'Conditions are favorable for tornadoes to form.',
      recomendacion: 'Identifica un refugio sin ventanas y sigue las noticias.',
      instruccionOriginal: 'Identify a shelter and monitor local news.',
      traduccionAutomatica: true,
      traduccionFallida: false,
    }

    render(
      <AlertBanner
        estado={{ status: 'ready', data: { estado: 'ok', alertas: [bilingue] } }}
        onRetry={vi.fn()}
      />,
    )

    expect(screen.getByText(/Traducido automáticamente/i)).toBeTruthy()
    expect(screen.getByText(/Urgencia Inmediata/i)).toBeTruthy()
    expect(screen.getByText(/Certeza Posible/i)).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: /Ver explicación y precauciones de Vigilancia de tornado/i }))

    expect(screen.getByText(/Qué significa/i)).toBeTruthy()
    expect(screen.getByText(/Qué hacer/i)).toBeTruthy()
    expect(screen.getByText(/Descripción oficial/i)).toBeTruthy()
    expect(screen.getByText(/Vigilancia vs\. Aviso/i)).toBeTruthy()
    expect(screen.getByText(/Las condiciones permiten la formación de tornados/i)).toBeTruthy()

    const btnIdioma = screen.getByRole('button', { name: /Ver original en inglés/i })
    fireEvent.click(btnIdioma)

    expect(screen.getByText(/Tornado Watch/i)).toBeTruthy()
    expect(screen.getByText(/Conditions are favorable for tornadoes to form/i)).toBeTruthy()
    expect(screen.getByText(/Identify a shelter and monitor local news/i)).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: /Ver en español/i }))
    expect(screen.getByText(/Las condiciones permiten la formación de tornados/i)).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: /Ver original en inglés/i }))
    fireEvent.click(screen.getByRole('button', { name: /Cerrar/i }))
    fireEvent.click(
      screen.getByRole('button', { name: /Ver explicación y precauciones de Vigilancia de tornado/i }),
    )

    expect(screen.getByText(/Las condiciones permiten la formación de tornados/i)).toBeTruthy()
    expect(screen.getByRole('button', { name: /Ver original en inglés/i })).toBeTruthy()
  })

  it('cuando falla la traducción automática muestra el original con un aviso sin ocultar la alerta', () => {
    const conFallback: Alerta = {
      evento: 'Aviso de tormenta severa',
      eventoOriginal: 'Severe Thunderstorm Warning',
      tipo: 'aviso',
      severidad: 'Severa',
      titular: 'Aviso de tormenta severa vigente',
      zona: 'Polk, FL',
      inicio: '2026-12-14T06:32:00Z',
      expira: '2026-12-16T00:00:00Z',
      fuente: 'NWS',
      categoria: 'tormenta',
      descripcion: 'Damaging winds up to 60 mph (97 km/h) expected.',
      recomendacion: 'Move indoors away from windows.',
      traduccionAutomatica: false,
      traduccionFallida: true,
    }

    render(
      <AlertBanner
        estado={{ status: 'ready', data: { estado: 'ok', alertas: [conFallback] } }}
        onRetry={vi.fn()}
      />,
    )

    expect(screen.getByText(/Falló la traducción automática/i)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: /Ver explicación y precauciones/i }))
    expect(screen.getByText(/Damaging winds up to 60 mph/i)).toBeTruthy()
  })

  it('estructura las secciones con viñetas del NWS, aplica clase de severidad en el modal y anima el SVG', () => {
    const invernal: Alerta = {
      evento: 'Aviso de clima invernal',
      tipo: 'aviso_info',
      severidad: 'Moderada',
      titular: 'Aviso de clima invernal',
      zona: 'Antrim; Kalkaska',
      inicio: '2026-12-17T18:53:00Z',
      expira: '2026-12-18T18:00:00Z',
      fuente: 'NWS',
      categoria: 'invierno',
      descripcion:
        '• Qué está ocurriendo: La nieve ligera pasará a nieve de efecto lago.\n\n• Dónde: Condados de Antrim y Kalkaska.',
      recomendacion: 'Reduzca la velocidad y tenga precaución al viajar.',
      traduccionAutomatica: true,
    }

    const { container } = render(
      <AlertBanner
        estado={{ status: 'ready', data: { estado: 'ok', alertas: [invernal] } }}
        onRetry={vi.fn()}
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: /Ver explicación y precauciones/i }))

    expect(container.querySelector('.alerta-modal .alerta-sev--moderada')).not.toBeNull()
    expect(container.querySelectorAll('.alerta-modal__oficial-item')).toHaveLength(2)
    expect(screen.getByText(/La nieve ligera pasará a nieve de efecto lago/i)).toBeTruthy()
    expect(container.querySelector('.alerta-modal__medallon .alerta-svg__copo')).not.toBeNull()
  })
})
