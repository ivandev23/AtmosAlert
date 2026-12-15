import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import type { ActividadId, DiaEvaluado } from '../../types'
import { DiaCard } from './DiaCard'

beforeAll(() => {
  // jsdom no trae matchMedia (lo usa motion para prefers-reduced-motion)
  window.matchMedia ??= ((query: string) => ({
    matches: false, media: query, onchange: null,
    addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, dispatchEvent: () => false,
  })) as typeof window.matchMedia
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

const diaBase: DiaEvaluado = {
  fecha: '2026-12-10',
  puntaje: 100,
  recomendacion: 'conviene',
  etiqueta: 'Conviene',
  hayAlerta: false,
  motivo: 'Todas las condiciones están dentro de lo ideal para la actividad.',
  codigoClima: 0,
  probabilidadLluvia: 5,
  limiteLluvia: 30,
  temperaturaMin: 12,
  temperaturaMax: 21,
  limiteTemperaturaMin: 8,
  limiteTemperaturaMax: 24,
  detalle: { lluvia: 40, temperatura: 30, viento: 20, uv: 10 },
}

function pintar(cambios: Partial<DiaEvaluado>, actividad: ActividadId = 'correr') {
  return render(
    <ul>
      <DiaCard dia={{ ...diaBase, ...cambios }} actividad={actividad} indice={0} esMejor={false} />
    </ul>,
  )
}

const checkOptimo = () => screen.queryByRole('img', { name: /condiciones óptimas/i })

describe('DiaCard · indicador óptimo y tooltip adaptado por categoría', () => {
  it('condiciones óptimas (100) muestra el chulo minimalista al cargar y no el tooltip hasta hacer hover', () => {
    const { container } = pintar({})
    expect(checkOptimo()).not.toBeNull()
    expect(container.querySelector('.tip__burbuja')).toBeNull()

    fireEvent.pointerEnter(screen.getByRole('article'), { pointerType: 'mouse' })
    expect(container.querySelector('.tip__burbuja .ilu__foto')).not.toBeNull()
    expect(screen.getByText(/12 °C – 21 °C · Día despejado/)).not.toBeNull()
  })

  it('día frío en Correr muestra foto de frío, marco azul con copo de nieve y temperatura mínima en °C', () => {
    vi.useFakeTimers()
    const { container } = pintar({
      puntaje: 79,
      temperaturaMin: 1,
      temperaturaMax: 12,
      limiteTemperaturaMin: 8,
      motivo: 'Mínima de 1 °C (ideal desde 8 °C).',
    })
    expect(checkOptimo()).toBeNull()

    fireEvent.pointerEnter(screen.getByRole('article'), { pointerType: 'mouse' })
    act(() => {
      vi.advanceTimersByTime(50)
    })
    const foto = container.querySelector('.tip__burbuja .ilu__foto') as HTMLImageElement | null
    expect(foto).not.toBeNull()
    expect(foto?.dataset.estado).toBe('correr-frio')
    expect(foto?.getAttribute('src')).toContain('actividad-correr-frio')
    expect(container.querySelector('.ilu__marco--frio .ilu__aviso')).not.toBeNull()
    expect(screen.getByText(/1 °C – 12 °C · Hace frío, sal abrigado/)).not.toBeNull()
    expect(screen.getByText(/1 °C.*capas térmicas ligeras y guantes/i)).not.toBeNull()
  })

  it('día caluroso en Correr muestra foto de calor para correr, marco de aviso y temperatura máxima en °C', () => {
    const { container } = pintar({
      puntaje: 71,
      codigoClima: 2,
      temperaturaMin: 26.9,
      temperaturaMax: 32.9,
      limiteTemperaturaMax: 24,
      motivo: 'Máxima de 32.9 °C (ideal hasta 24 °C).',
    })
    expect(checkOptimo()).toBeNull()

    fireEvent.pointerEnter(screen.getByRole('article'), { pointerType: 'mouse' })
    const foto = container.querySelector('.tip__burbuja .ilu__foto') as HTMLImageElement | null
    expect(foto).not.toBeNull()
    expect(foto?.dataset.estado).toBe('correr-calor')
    expect(foto?.getAttribute('src')).toContain('actividad-correr-calor')
    expect(container.querySelector('.ilu__marco--precaucion .ilu__aviso')).not.toBeNull()
    expect(screen.getByText(/26\.9 °C – 32\.9 °C · Calor intenso/)).not.toBeNull()
    expect(screen.getByText(/32\.9 °C.*corre temprano o al atardecer/i)).not.toBeNull()
  })

  it('lluvia en Moto muestra moto bajo lluvia con marco visual y recomienda traje impermeable', () => {
    const { container } = pintar(
      {
        puntaje: 60,
        recomendacion: 'con_precaucion',
        etiqueta: 'Con precaución',
        probabilidadLluvia: 100,
        limiteLluvia: 20,
        codigoClima: 61,
      },
      'moto',
    )
    fireEvent.pointerEnter(screen.getByRole('button', { name: /Con precaución/ }), { pointerType: 'mouse' })
    const foto = container.querySelector('.tip__burbuja .ilu__foto') as HTMLImageElement | null
    expect(foto).not.toBeNull()
    expect(foto?.dataset.estado).toBe('moto-lluvia')
    expect(foto?.getAttribute('src')).toContain('actividad-moto-precaucion')
    expect(container.querySelector('.ilu__marco--precaucion .ilu__aviso')).not.toBeNull()
    expect(screen.getByText(/Usa traje impermeable completo/i)).not.toBeNull()
  })

  it('viento fuerte en Ciclismo (sin lluvia) y UV alto en Playa muestran foto acorde al clima real', () => {
    const { container } = pintar(
      {
        puntaje: 68,
        recomendacion: 'con_precaucion',
        etiqueta: 'Con precaución',
        codigoClima: 2,
        motivo: 'Viento de 42 km/h (ideal hasta 25 km/h).',
      },
      'ciclismo',
    )
    fireEvent.pointerEnter(screen.getByRole('article'), { pointerType: 'mouse' })
    const fotoViento = container.querySelector('.tip__burbuja .ilu__foto') as HTMLImageElement | null
    expect(fotoViento?.dataset.estado).toBe('ciclismo-viento')
    expect(fotoViento?.getAttribute('src')).not.toContain('precaucion')
    expect(container.querySelector('.ilu__marco--precaucion .ilu__aviso')).not.toBeNull()
    expect(screen.getByText(/sujeta firme el manillar/i)).not.toBeNull()
    cleanup()

    const playa = pintar(
      {
        puntaje: 72,
        recomendacion: 'con_precaucion',
        etiqueta: 'Con precaución',
        codigoClima: 1,
        motivo: 'Índice UV de 10 (ideal hasta 7).',
      },
      'playa',
    )
    fireEvent.pointerEnter(screen.getByRole('article'), { pointerType: 'mouse' })
    const fotoUv = playa.container.querySelector('.tip__burbuja .ilu__foto') as HTMLImageElement | null
    expect(fotoUv?.dataset.estado).toBe('playa-calor')
    expect(fotoUv?.getAttribute('src')).toContain('actividad-playa')
    expect(playa.container.querySelector('.ilu__marco--uv .ilu__aviso')).not.toBeNull()
    expect(screen.getByText(/bloqueador FPS 50\+/i)).not.toBeNull()
    cleanup()

    const biciCalorUv = pintar(
      {
        puntaje: 83,
        recomendacion: 'con_precaucion',
        etiqueta: 'Con precaución',
        codigoClima: 1,
        temperaturaMin: 26.8,
        temperaturaMax: 33.3,
        limiteTemperaturaMax: 28,
        motivo: 'Máxima de 33.3 °C (ideal hasta 28 °C). Índice UV de 7.3 (límite 7).',
      },
      'ciclismo',
    )
    fireEvent.pointerEnter(screen.getByRole('article'), { pointerType: 'mouse' })
    const fotoBici = biciCalorUv.container.querySelector('.tip__burbuja .ilu__foto') as HTMLImageElement | null
    expect(fotoBici?.dataset.estado).toBe('ciclismo-calor')
    expect(fotoBici?.getAttribute('src')).toContain('actividad-ciclismo')
    expect(biciCalorUv.container.querySelector('.ilu__marco--uv .ilu__aviso')).not.toBeNull()
    expect(screen.getByText(/33\.3 °C · Calor intenso · UV alto/)).not.toBeNull()
  })

  it('día no_conviene o con alerta nombra la alerta traducida en el tooltip y usa marco azul en alerta invernal', () => {
    const { container } = pintar(
      {
        puntaje: 35,
        recomendacion: 'no_conviene',
        etiqueta: 'No conviene',
        hayAlerta: true,
        alertaEvento: 'Vigilancia de inundaciones',
        alertaCategoria: 'inundacion',
        codigoClima: 95,
        probabilidadLluvia: 96,
        limiteLluvia: 30,
        motivo: 'Alerta vigente: Vigilancia de inundaciones. Probabilidad de lluvia de 96%.',
      },
      'correr',
    )
    fireEvent.pointerEnter(screen.getByRole('article'), { pointerType: 'mouse' })
    const foto = container.querySelector('.tip__burbuja .ilu__foto') as HTMLImageElement | null
    expect(foto?.dataset.estado).toBe('correr-lluvia')
    expect(container.querySelector('.ilu__marco--peligro .ilu__aviso')).not.toBeNull()
    expect(screen.getByText(/Alerta vigente \(Vigilancia de inundaciones\)/i)).not.toBeNull()
    cleanup()

    const invierno = pintar(
      {
        puntaje: 30,
        recomendacion: 'no_conviene',
        etiqueta: 'No conviene',
        hayAlerta: true,
        alertaEvento: 'Aviso de clima invernal',
        alertaCategoria: 'invierno',
        temperaturaMin: -16.1,
        temperaturaMax: -11.7,
        limiteTemperaturaMin: 16,
        probabilidadLluvia: 100,
        limiteLluvia: 15,
        codigoClima: 75,
        motivo: 'Alerta vigente: Aviso de clima invernal. Mínima de -16.1 °C.',
      },
      'picnic',
    )
    fireEvent.pointerEnter(screen.getByRole('article'), { pointerType: 'mouse' })
    const fotoInv = invierno.container.querySelector('.tip__burbuja .ilu__foto') as HTMLImageElement | null
    expect(fotoInv?.dataset.estado).toBe('picnic-frio')
    expect(invierno.container.querySelector('.ilu__marco--frio .ilu__aviso')).not.toBeNull()
    expect(screen.getByText(/-16\.1 °C – -11\.7 °C · Clima invernal/)).not.toBeNull()
    expect(screen.getByText(/Alerta vigente \(Aviso de clima invernal\)/i)).not.toBeNull()
  })

  it('cuando hayAlerta muestra botón Info alerta después del anillo y abre la ventana con detalle e imagen', () => {
    HTMLDialogElement.prototype.showModal = vi.fn(function (this: HTMLDialogElement) {
      this.setAttribute('open', '')
    })
    HTMLDialogElement.prototype.close = vi.fn(function (this: HTMLDialogElement) {
      this.removeAttribute('open')
    })

    const { container } = pintar(
      {
        puntaje: 36,
        recomendacion: 'no_conviene',
        etiqueta: 'No conviene',
        hayAlerta: true,
        alertaEvento: 'Aviso de clima invernal',
        alertaCategoria: 'invierno',
        alertaSeveridad: 'Moderada',
        alertaDescripcion: 'Nevadas o lluvia helada con vías resbaladizas.',
        alertaRecomendacion: 'Evita rodar en vías heladas y usa capas térmicas.',
        alertaZona: 'Anchorage, AK',
        alertaExpira: '2026-12-16T00:00:00Z',
        temperaturaMin: -4.1,
        temperaturaMax: 0,
        limiteTemperaturaMin: 8,
        probabilidadLluvia: 89,
        limiteLluvia: 25,
        motivo: 'Alerta vigente: Aviso de clima invernal.',
      },
      'moto',
    )

    const visual = container.querySelector('.day__visual')
    expect(visual?.firstElementChild?.classList.contains('ring')).toBe(true)

    const btn = screen.getByRole('button', { name: /Ver información de la alerta: Aviso de clima invernal/i })
    expect(visual?.contains(btn)).toBe(true)

    fireEvent.click(btn)
    expect(screen.getByRole('img', { name: /Ilustración de referencia: clima invernal/i })).not.toBeNull()
    expect(screen.getByText(/Nevadas o lluvia helada con vías resbaladizas\./i)).not.toBeNull()
    expect(screen.getByText(/Evita rodar en vías heladas y usa capas térmicas\./i)).not.toBeNull()
  })

  it('calor intenso en Viaje y frío en Senderismo muestran imágenes de calor y frío respectivamente', () => {
    const viaje = pintar(
      {
        puntaje: 74,
        codigoClima: 2,
        temperaturaMax: 35,
        limiteTemperaturaMax: 30,
        motivo: 'Máxima de 35 °C (ideal hasta 30 °C).',
      },
      'viaje',
    )
    fireEvent.pointerEnter(screen.getByRole('article'), { pointerType: 'mouse' })
    const fotoViaje = viaje.container.querySelector('.tip__burbuja .ilu__foto') as HTMLImageElement | null
    expect(fotoViaje?.dataset.estado).toBe('viaje-calor')
    expect(fotoViaje?.getAttribute('src')).toContain('actividad-viaje-calor')
    expect(screen.getByText(/Con 35 °C, hidrátate/i)).not.toBeNull()
    cleanup()

    const sendero = pintar(
      {
        puntaje: 76,
        codigoClima: 3,
        temperaturaMin: 2,
        limiteTemperaturaMin: 6,
        motivo: 'Mínima de 2 °C (ideal desde 6 °C).',
      },
      'senderismo',
    )
    fireEvent.pointerEnter(screen.getByRole('article'), { pointerType: 'mouse' })
    const fotoSendero = sendero.container.querySelector('.tip__burbuja .ilu__foto') as HTMLImageElement | null
    expect(fotoSendero?.dataset.estado).toBe('senderismo-frio')
    expect(fotoSendero?.getAttribute('src')).toContain('frio-abrigado')
    expect(screen.getByText(/2 °C.*chaqueta térmica/i)).not.toBeNull()
  })

  it('sin precaución climática muestra la foto normal de la categoría sin marco de alerta', () => {
    const { container } = pintar({ puntaje: 85, codigoClima: 3 }, 'picnic')
    fireEvent.pointerEnter(screen.getByRole('article'), { pointerType: 'mouse' })
    const fotoPicnic = container.querySelector('.tip__burbuja .ilu__foto') as HTMLImageElement | null
    expect(fotoPicnic).not.toBeNull()
    expect(fotoPicnic?.dataset.estado).toBe('picnic')
    expect(container.querySelector('.ilu__marco--normal')).not.toBeNull()
    expect(container.querySelector('.ilu__aviso')).toBeNull()
    expect(screen.getByText(/hacer picnic/i)).not.toBeNull()
    cleanup()

    const moto = pintar({ puntaje: 90, codigoClima: 2 }, 'moto')
    fireEvent.pointerEnter(screen.getByRole('article'), { pointerType: 'mouse' })
    const fotoMoto = moto.container.querySelector('.tip__burbuja .ilu__foto') as HTMLImageElement | null
    expect(fotoMoto).not.toBeNull()
    expect(fotoMoto?.dataset.estado).toBe('moto')
    expect(screen.getByText(/andar en moto/i)).not.toBeNull()
  })

  it('día Conviene con códigoClima >= 51 pero lluvia debajo del límite NO muestra lluvia ni marco de alerta', () => {
    const { container } = pintar(
      {
        puntaje: 100,
        recomendacion: 'conviene',
        etiqueta: 'Conviene',
        codigoClima: 61,
        probabilidadLluvia: 10,
        limiteLluvia: 20,
      },
      'moto',
    )
    fireEvent.pointerEnter(screen.getByRole('article'), { pointerType: 'mouse' })
    const foto = container.querySelector('.tip__burbuja .ilu__foto') as HTMLImageElement | null
    expect(foto?.dataset.estado).toBe('moto')
    expect(foto?.getAttribute('src')).toContain('actividad-moto.webp')
    expect(container.querySelector('.ilu__marco--normal')).not.toBeNull()
    expect(container.querySelector('.ilu__aviso')).toBeNull()
    cleanup()

    const calor = pintar(
      {
        puntaje: 88,
        recomendacion: 'con_precaucion',
        etiqueta: 'Con precaución',
        codigoClima: 51,
        probabilidadLluvia: 10,
        limiteLluvia: 30,
        temperaturaMax: 27,
        limiteTemperaturaMax: 24,
        motivo: 'Máxima de 27 °C (ideal hasta 24 °C). Índice UV de 7.3 (límite 6).',
      },
      'correr',
    )
    fireEvent.pointerEnter(screen.getByRole('article'), { pointerType: 'mouse' })
    const fotoCalor = calor.container.querySelector('.tip__burbuja .ilu__foto') as HTMLImageElement | null
    expect(fotoCalor?.dataset.estado).toBe('correr-calor')
    expect(fotoCalor?.getAttribute('src')).toContain('actividad-correr-calor')
  })

  it('no entra en bucle infinito aunque el tooltip no quepa ni arriba ni abajo del viewport', () => {
    const originalRect = HTMLElement.prototype.getBoundingClientRect
    HTMLElement.prototype.getBoundingClientRect = function () {
      if (this.classList.contains('tip__burbuja')) {
        return new DOMRect(900, -40, 300, 900)
      }
      return new DOMRect(0, 0, 400, 300)
    }
    try {
      const { container } = pintar({})
      fireEvent.pointerEnter(screen.getByRole('article'), { pointerType: 'mouse' })
      expect(container.querySelector('.tip__burbuja')).not.toBeNull()
    } finally {
      HTMLElement.prototype.getBoundingClientRect = originalRect
    }
  })
})
