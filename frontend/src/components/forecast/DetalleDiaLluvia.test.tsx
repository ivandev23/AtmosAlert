import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import type { DiaLluvia, DiaPronostico, HoraLluvia, Ubicacion } from '../../types'
import { DetalleDiaLluvia } from './DetalleDiaLluvia'

afterEach(cleanup)

const ubicacion = { id: 'bog', nombre: 'Bogotá', region: 'Cundinamarca', pais: 'Colombia', lat: 4.6, lon: -74.1 } as Ubicacion
const dia: DiaLluvia = { fecha: '2026-12-15', probabilidadMaxLluvia: 70, precipitacionMm: 3 }
const clima: DiaPronostico = {
  fecha: '2026-12-15', codigoClima: 63, maxima: 19.6, minima: 9.2, probabilidadLluvia: 70, vientoMaxKmh: 31, uv: 6.4,
}
const horas: HoraLluvia[] = [
  { hora: '2026-12-15T14:00', probabilidadLluvia: 60, precipitacionMm: 0.4 },
  { hora: '2026-12-15T15:00', probabilidadLluvia: 80, precipitacionMm: 1.6 },
]

describe('DetalleDiaLluvia', () => {
  it('muestra el día, la ubicación y la nube grande sin recuadro', () => {
    const { container } = render(<DetalleDiaLluvia dia={dia} clima={clima} horas={horas} ubicacion={ubicacion} />)
    expect(screen.getByText('Martes, 15 de diciembre')).toBeTruthy()
    expect(screen.getByText('Bogotá, Cundinamarca, Colombia')).toBeTruthy()
    expect(screen.getByRole('img', { name: 'Lluvia moderada' })).toBeTruthy()
    expect(container.querySelector('.nube-lluvia__cielo')).toBeNull()
  })

  it('muestra estado del cielo, temperaturas, intensidad, viento y UV', () => {
    render(<DetalleDiaLluvia dia={dia} clima={clima} horas={horas} ubicacion={ubicacion} />)
    expect(screen.getByText('Lluvia', { selector: '.detalle-lluvia__cielo-texto' })).toBeTruthy()
    expect(screen.getByText('20°')).toBeTruthy()
    expect(screen.getByText('9°')).toBeTruthy()
    expect(screen.getByText('De 1 a 5 mm en el día')).toBeTruthy()
    expect(screen.getByText('3.0 mm')).toBeTruthy()
    expect(screen.getByText('70%')).toBeTruthy()
    expect(screen.getByText('31 km/h')).toBeTruthy()
    expect(screen.getByText('Fuerte')).toBeTruthy()
    expect(screen.getByText('6')).toBeTruthy()
    expect(screen.getByText('Alto')).toBeTruthy()
  })

  it('dibuja la lluvia por horas cuando el día tiene datos horarios', () => {
    const { container } = render(<DetalleDiaLluvia dia={dia} clima={clima} horas={horas} ubicacion={ubicacion} />)
    expect(container.querySelectorAll('.detalle-lluvia__barra')).toHaveLength(2)
    expect(screen.getByText(/más lluvia a las 15:00 con 1.6 mm/i)).toBeTruthy()
  })

  it('sin datos horarios ni pronóstico, no muestra esas partes', () => {
    const { container } = render(<DetalleDiaLluvia dia={dia} horas={[]} ubicacion={ubicacion} />)
    expect(container.querySelector('.detalle-lluvia__horas')).toBeNull()
    expect(container.querySelector('.detalle-lluvia__temp')).toBeNull()
    expect(screen.queryByText(/km\/h/)).toBeNull()
    expect(screen.getByText('3.0 mm')).toBeTruthy()
  })
})
