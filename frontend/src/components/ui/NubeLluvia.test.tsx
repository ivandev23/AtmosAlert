import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { NubeLluvia } from './NubeLluvia'

afterEach(cleanup)

function gotas(icono: HTMLElement) {
  return icono.querySelectorAll('.nube-lluvia__gota').length
}

describe('NubeLluvia', () => {
  it('un día seco no tiene gotas y se anuncia como "Día seco"', () => {
    render(<NubeLluvia nivel="seco" conSol={false} etiqueta="Día seco" />)
    const icono = screen.getByRole('img', { name: 'Día seco' })
    expect(gotas(icono)).toBe(0)
    expect(icono.querySelector('.nube-lluvia__sol')).toBeNull()
  })

  it('un día seco con sol dibuja el sol asomando', () => {
    render(<NubeLluvia nivel="seco" conSol etiqueta="Día seco" />)
    expect(screen.getByRole('img').querySelector('.nube-lluvia__sol')).not.toBeNull()
  })

  it('la intensidad se nota en la cantidad de gotas', () => {
    render(
      <>
        <NubeLluvia nivel="ligera" conSol={false} etiqueta="Lluvia ligera" />
        <NubeLluvia nivel="moderada" conSol={false} etiqueta="Lluvia moderada" />
        <NubeLluvia nivel="fuerte" conSol={false} etiqueta="Lluvia fuerte" />
      </>,
    )
    const ligera = gotas(screen.getByRole('img', { name: 'Lluvia ligera' }))
    const moderada = gotas(screen.getByRole('img', { name: 'Lluvia moderada' }))
    const fuerte = gotas(screen.getByRole('img', { name: 'Lluvia fuerte' }))

    expect(ligera).toBeGreaterThanOrEqual(2)
    expect(ligera).toBeLessThanOrEqual(3)
    expect(moderada).toBeGreaterThanOrEqual(4)
    expect(moderada).toBeLessThanOrEqual(5)
    expect(fuerte).toBeGreaterThanOrEqual(6)
  })

  it('las gotas no caen sincronizadas', () => {
    render(<NubeLluvia nivel="fuerte" conSol={false} etiqueta="Lluvia fuerte" />)
    const retrasos = [...screen.getByRole('img').querySelectorAll<SVGElement>('.nube-lluvia__gota')]
      .map((g) => g.style.animationDelay)
    expect(new Set(retrasos).size).toBe(retrasos.length)
  })

  it('dos nubes en la misma página no comparten ids de degradado', () => {
    render(
      <>
        <NubeLluvia nivel="seco" conSol={false} etiqueta="A" />
        <NubeLluvia nivel="seco" conSol={false} etiqueta="B" />
      </>,
    )
    const ids = [...document.querySelectorAll('linearGradient')].map((g) => g.id)
    expect(ids.length).toBeGreaterThanOrEqual(2)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('el cielo de fondo cambia con la intensidad', () => {
    render(
      <>
        <NubeLluvia nivel="seco" conSol etiqueta="Día seco" />
        <NubeLluvia nivel="fuerte" conSol={false} etiqueta="Lluvia fuerte" />
      </>,
    )
    const cieloSeco = screen.getByRole('img', { name: 'Día seco' }).querySelector('.nube-lluvia__cielo')
    const cieloFuerte = screen.getByRole('img', { name: 'Lluvia fuerte' }).querySelector('.nube-lluvia__cielo')
    expect(cieloSeco?.getAttribute('class')).toContain('nube-lluvia__cielo--despejado')
    expect(cieloFuerte?.getAttribute('class')).toContain('nube-lluvia__cielo--fuerte')
  })
})
