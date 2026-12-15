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
})
