import { describe, expect, it } from 'vitest'
import { calcularRecorte, recorteInicial, validarArchivo } from './recorte'

describe('recorte', () => {
  it('recorteInicial centra el cuadrado mayor en imágenes rectangulares', () => {
    expect(recorteInicial(400, 200)).toEqual({ x: 100, y: 0, lado: 200 })
    expect(recorteInicial(200, 400)).toEqual({ x: 0, y: 100, lado: 200 })
  })

  it('calcularRecorte conserva el centro con zoom 1 y acota el desplazamiento', () => {
    expect(calcularRecorte(400, 200, 1, 0, 0)).toEqual({ x: 100, y: 0, lado: 200 })
    const ampliado = calcularRecorte(400, 200, 2, 1, 1)
    expect(ampliado.lado).toBe(100)
    expect(ampliado.x).toBe(300)
    expect(ampliado.y).toBe(100)
  })

  it('validarArchivo rechaza GIF y archivos mayores a 2 MB con los mensajes del servidor', () => {
    expect(validarArchivo({ type: 'image/gif', size: 1024 })).toBe('Usa una imagen JPG, PNG o WebP.')
    expect(validarArchivo({ type: 'image/png', size: 2 * 1024 * 1024 + 1 })).toBe(
      'La foto no puede superar 2 MB.',
    )
    expect(validarArchivo({ type: 'image/jpeg', size: 500_000 })).toBeNull()
    expect(validarArchivo({ type: 'image/webp', size: 2 * 1024 * 1024 })).toBeNull()
  })
})
