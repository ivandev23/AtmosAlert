/**
 * Lluvia estimada por satélite para todo el mundo: NASA GPM IMERG (promedio de 30 min),
 * servido por NASA GIBS. Es público, sin llave y con CORS abierto. No es radar: es una
 * estimación por satélite, más gruesa (~10 km) y con unas 4 a 6 horas de retraso.
 */
const GIBS = 'https://gibs.earthdata.nasa.gov'
export const SATELITE_CAPA = 'IMERG_Precipitation_Rate_30min'
const MATRIZ = 'GoogleMapsCompatible_Level6'
export const SATELITE_ZOOM_NATIVO = 6
export const SATELITE_FUENTE = 'NASA GPM IMERG (satélite)'
export const SATELITE_ATRIBUCION = 'Lluvia satelital: <a href="https://earthdata.nasa.gov/gibs" target="_blank" rel="noopener">NASA GIBS / GPM IMERG</a>'
/** Las imágenes llegan con retraso; pasado esto se avisa que están más viejas de lo normal. */
export const SATELITE_VIGENCIA_MS = 8 * 60 * 60 * 1000
const CUADROS = 8
const PASO_MS = 30 * 60 * 1000

export const urlSatelite = (tiempo: string) =>
  `${GIBS}/wmts/epsg3857/best/${SATELITE_CAPA}/default/${tiempo}/${MATRIZ}/{z}/{y}/{x}.png`

/** Fecha ISO sin milisegundos (GIBS no los acepta). */
const iso = (ms: number) => `${new Date(ms).toISOString().slice(0, 19)}Z`

/** Últimas imágenes disponibles (cada 30 min), de la más vieja a la más reciente. */
export async function getTiemposSatelite(signal?: AbortSignal): Promise<string[]> {
  const fin = Date.now()
  const inicio = fin - 2 * 24 * 60 * 60 * 1000
  const url = `${GIBS}/wmts/epsg3857/best/1.0.0/${SATELITE_CAPA}/default/${MATRIZ}/all/${iso(inicio)}--${iso(fin)}.xml`
  let res: Response
  try {
    res = await fetch(url, { signal })
  } catch (e) {
    if (e instanceof DOMException && e.name === 'AbortError') throw e
    throw new Error('No se pudo conectar con el servicio satelital de NASA.')
  }
  if (!res.ok) throw new Error(`NASA GIBS respondió con error ${res.status}.`)

  // <Domain>inicio/fin/PT30M,...</Domain>: interesa el final del último intervalo.
  const xml = new DOMParser().parseFromString(await res.text(), 'text/xml')
  const dominio = xml.getElementsByTagName('Domain')[0]?.textContent ?? ''
  const ultimo = dominio.split(',').at(-1)?.split('/')[1]
  const finMs = ultimo ? Date.parse(ultimo) : Number.NaN
  if (Number.isNaN(finMs)) throw new Error('NASA no informó imágenes satelitales disponibles.')
  return Array.from({ length: CUADROS }, (_, i) => iso(finMs - (CUADROS - 1 - i) * PASO_MS))
}

interface EntradaColor {
  r: number
  g: number
  b: number
  mmh: number
}

let paleta: Promise<EntradaColor[]> | null = null

/** Paleta oficial de la capa (color -> mm/h), se descarga una sola vez. */
function getPaleta(): Promise<EntradaColor[]> {
  paleta ??= fetch(`${GIBS}/colormaps/v1.3/GPM_Precipitation_Rate.xml`)
    .then((r) => {
      if (!r.ok) throw new Error(`Error ${r.status}`)
      return r.text()
    })
    .then((txt) => {
      const xml = new DOMParser().parseFromString(txt, 'text/xml')
      return [...xml.getElementsByTagName('ColorMapEntry')]
        .filter((e) => e.getAttribute('transparent') === 'false')
        .map((e) => {
          const [r, g, b] = (e.getAttribute('rgb') ?? '0,0,0').split(',').map(Number)
          const mmh = Number.parseFloat((e.getAttribute('value') ?? '[0').slice(1))
          return { r, g, b, mmh }
        })
    })
    .catch((e: unknown) => {
      paleta = null
      throw e
    })
  return paleta
}

/**
 * Lluvia (mm/h) en un punto: se lee el píxel de la imagen y se busca su color en la
 * paleta oficial. null si el píxel es transparente (sin lluvia).
 */
export async function getValorSatelite(lat: number, lonMapa: number, tiempo: string, signal?: AbortSignal): Promise<number | null> {
  // El mapa repetido usa longitudes fuera de ±180: el mosaico se busca en la vuelta principal.
  const lon = ((((lonMapa + 180) % 360) + 360) % 360) - 180
  const z = SATELITE_ZOOM_NATIVO
  const n = 2 ** z
  const rad = (lat * Math.PI) / 180
  const xf = ((lon + 180) / 360) * n
  const yf = ((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) * n
  const x = Math.floor(xf)
  const y = Math.floor(yf)
  const url = urlSatelite(tiempo).replace('{z}', String(z)).replace('{y}', String(y)).replace('{x}', String(x))

  const [colores, res] = await Promise.all([getPaleta(), fetch(url, { signal })])
  if (!res.ok) throw new Error(`NASA GIBS respondió con error ${res.status}.`)
  const imagen = await createImageBitmap(await res.blob())
  const lienzo = new OffscreenCanvas(1, 1)
  const ctx = lienzo.getContext('2d')!
  const px = Math.min(imagen.width - 1, Math.floor((xf - x) * imagen.width))
  const py = Math.min(imagen.height - 1, Math.floor((yf - y) * imagen.height))
  ctx.drawImage(imagen, px, py, 1, 1, 0, 0, 1, 1)
  imagen.close()
  const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data
  if (a < 128) return null

  let mejor = colores[0]
  let dist = Infinity
  for (const c of colores) {
    const d = (c.r - r) ** 2 + (c.g - g) ** 2 + (c.b - b) ** 2
    if (d < dist) {
      dist = d
      mejor = c
    }
  }
  return mejor.mmh
}

export interface NivelSatelite {
  desde: number
  etiqueta: string
  color: string
}

/** Escala simplificada de la paleta oficial (mm/h). */
export const LEYENDA_SATELITE: NivelSatelite[] = [
  { desde: 0.1, etiqueta: 'Llovizna', color: 'rgb(0,118,78)' },
  { desde: 0.5, etiqueta: 'Lluvia ligera', color: 'rgb(78,195,0)' },
  { desde: 2, etiqueta: 'Moderada', color: 'rgb(255,176,6)' },
  { desde: 5, etiqueta: 'Fuerte', color: 'rgb(255,66,51)' },
  { desde: 10, etiqueta: 'Muy fuerte', color: 'rgb(231,0,0)' },
  { desde: 20, etiqueta: 'Torrencial', color: 'rgb(113,0,0)' },
]

export function intensidadSatelite(mmh: number | null): string {
  if (mmh === null || mmh < LEYENDA_SATELITE[0].desde) return 'Sin lluvia'
  return [...LEYENDA_SATELITE].reverse().find((n) => mmh >= n.desde)!.etiqueta
}
