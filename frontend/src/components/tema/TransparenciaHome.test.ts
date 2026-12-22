/// <reference types="node" />
import { readFileSync } from 'node:fs'
import { afterAll, beforeAll, expect, it } from 'vitest'

const estilos = document.createElement('style')
const inicio = document.createElement('div')

beforeAll(() => {
  // Las métricas también son tarjetas. Hay que reproducir el orden de estilos de la página.
  estilos.textContent = [
    readFileSync('src/index.css', 'utf8'),
    readFileSync('src/components/tema/home.css', 'utf8'),
  ].join('\n')
  document.head.append(estilos)
  inicio.className = 'home'
  inicio.innerHTML = `
    <header class="mp-header">
      <span class="mp-loc-btn__eyebrow">Pronóstico para</span>
      <a class="mp-navlink mp-navlink--activo">Inicio</a>
      <a class="mp-navlink">Noticias</a>
    </header>
    <div class="hero__panel"><small class="hero__place-sub">Región</small></div>
    <div class="hero__search"></div>
    <div class="card card--hover metric"></div>
  `
  document.body.append(inicio)
})

afterAll(() => {
  inicio.remove()
  estilos.remove()
  delete document.documentElement.dataset.theme
})

function canales(color: string) {
  return color.match(/[\d.]+/g)!.map(Number)
}

it.each(['light', 'dark'])('deja ver el video detrás de los paneles en modo %s', tema => {
  document.documentElement.dataset.theme = tema
  for (const panel of inicio.children) {
    const estilo = getComputedStyle(panel)
    const [, , , opacidad = 1] = canales(estilo.backgroundColor)
    expect(opacidad, panel.className).toBeLessThan(0.5)
    expect(estilo.backdropFilter, panel.className).toContain('blur(')
  }
})

function luminancia(rgb: number[]) {
  const [r, g, b] = rgb.map(c => {
    const v = c / 255
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

it('conserva el contraste AA de los textos pequeños incluso sobre un fotograma negro', () => {
  document.documentElement.dataset.theme = 'light'
  // En el extremo más transparente, el velo claro cubre el video al 50 %.
  const velo = [245, 248, 251].map(c => c * 0.5)
  for (const texto of inicio.querySelectorAll('.mp-header > *, .hero__place-sub')) {
    const panel = canales(getComputedStyle(texto.parentElement!).backgroundColor)
    const alfa = panel[3] ?? 1
    const fondo = velo.map((canal, i) => canal * (1 - alfa) + panel[i] * alfa)
    const tinta = canales(getComputedStyle(texto).color)
    const contraste = (luminancia(fondo) + 0.05) / (luminancia(tinta) + 0.05)
    expect.soft(contraste, texto.className).toBeGreaterThanOrEqual(4.5)
  }
})
