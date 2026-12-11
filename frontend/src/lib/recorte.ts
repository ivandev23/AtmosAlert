export interface RecorteCuadrado {
  x: number
  y: number
  lado: number
}

const TIPOS_PERMITIDOS = ['image/jpeg', 'image/png', 'image/webp']
const TAMANO_MAXIMO_BYTES = 2 * 1024 * 1024
const TAMANO_SALIDA = 256

/** Valida tipo MIME y límite de 2 MB antes de abrir el recortador o subir la foto. */
export function validarArchivo(f: { type: string; size: number }): string | null {
  if (!TIPOS_PERMITIDOS.includes(f.type)) return 'Usa una imagen JPG, PNG o WebP.'
  if (f.size > TAMANO_MAXIMO_BYTES) return 'La foto no puede superar 2 MB.'
  return null
}

/** Cuadrado máximo centrado dentro de las dimensiones originales. */
export function recorteInicial(ancho: number, alto: number): RecorteCuadrado {
  const lado = Math.min(ancho, alto)
  return {
    x: Math.round((ancho - lado) / 2),
    y: Math.round((alto - lado) / 2),
    lado,
  }
}

/** Calcula el rectángulo cuadrado según zoom (>= 1) y desplazamiento normalizado [-1, 1]. */
export function calcularRecorte(
  ancho: number,
  alto: number,
  zoom: number,
  panX: number,
  panY: number,
): RecorteCuadrado {
  const ladoBase = Math.min(ancho, alto)
  const lado = Math.max(1, Math.round(ladoBase / Math.max(1, zoom)))
  const sobranteX = Math.max(0, ancho - lado)
  const sobranteY = Math.max(0, alto - lado)
  const clampX = Math.max(-1, Math.min(1, panX))
  const clampY = Math.max(-1, Math.min(1, panY))
  return {
    x: Math.round(((clampX + 1) / 2) * sobranteX),
    y: Math.round(((clampY + 1) / 2) * sobranteY),
    lado,
  }
}

/** Recorta la región indicada y la exporta en un Blob WebP (o JPEG fallback) de 256×256 px. */
export function recortarA256(imagen: CanvasImageSource, r: RecorteCuadrado): Promise<Blob> {
  const canvas = document.createElement('canvas')
  canvas.width = TAMANO_SALIDA
  canvas.height = TAMANO_SALIDA
  const ctx = canvas.getContext('2d')
  if (!ctx) return Promise.reject(new Error('No se pudo preparar el lienzo de recorte.'))

  ctx.clearRect(0, 0, TAMANO_SALIDA, TAMANO_SALIDA)
  ctx.drawImage(imagen, r.x, r.y, r.lado, r.lado, 0, 0, TAMANO_SALIDA, TAMANO_SALIDA)

  return new Promise((resolver, rechazar) => {
    canvas.toBlob(
      (webp) => {
        if (webp?.type === 'image/webp') return resolver(webp)
        canvas.toBlob(
          (jpeg) => (jpeg ? resolver(jpeg) : rechazar(new Error('No se pudo exportar la foto.'))),
          'image/jpeg',
          0.9,
        )
      },
      'image/webp',
      0.9,
    )
  })
}
