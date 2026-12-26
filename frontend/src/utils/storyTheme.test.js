import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { css, storyTheme } from './storyTheme.js'

// As cores de verdade do app, nos dois temas (a imagem usa a do tema aberto)
const styles = ['main.css', 'palettes.css'].map(name => readFileSync(new URL(`../assets/${name}`, import.meta.url), 'utf8')).join('\n')
const COLORS = ['blue', 'green', 'purple', 'red', 'orange', 'yellow', 'teal', 'pink', 'indigo']
const ACCENTS = COLORS.flatMap(name => [...styles.matchAll(new RegExp(`--${name}-(?:solid-)?rgb: (\\d+), (\\d+), (\\d+)`, 'g'))]
  .map(match => ({ name, rgb: match.slice(1, 4).map(Number) })))
  // As claras do tema escuro (--x-rgb) não são usadas com texto branco
  .filter(({ rgb }) => contrast(rgb, [255, 255, 255]) >= 4.4)

const over = ([r, g, b, a = 1], under) => [r, g, b].map((c, i) => c * a + under[i] * (1 - a))
const fade = ([r, g, b, a = 1], amount) => [r, g, b, a * amount]

function luminance(rgb) {
  const [r, g, b] = rgb.map(c => c / 255).map(c => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

function contrast(a, b) {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (light + 0.05) / (dark + 0.05)
}

/** Fundo no ponto mais claro da altura `y` (debaixo do brilho, em x = 864). */
function backgroundAt(theme, y) {
  const glow = fade(theme.glow, 1 - Math.min(1, Math.max(0, y - 50) / 1250))
  const floor = fade(theme.floor, Math.max(0, (y - 1056) / 864))
  return over(floor, over(glow, theme.base))
}

describe('contraste dos textos da imagem', () => {
  it('acha as nove cores nos arquivos de estilo', () => {
    expect(new Set(ACCENTS.map(accent => accent.name)).size).toBe(9)
  })

  for (const background of ['dark', 'light', 'color']) {
    it(`fundo ${background}: 4,5:1 no texto e nos números, em qualquer cor`, () => {
      for (const { name, rgb } of ACCENTS) {
        const theme = storyTheme(rgb, background)
        for (const y of [380, 800, 1300, 1820]) {
          const page = backgroundAt(theme, y)
          for (const under of [page, over(theme.card, page)]) {
            const label = `${background} ${name} em ${y}`
            expect(contrast(over(theme.text, under), under), `texto ${label}`).toBeGreaterThanOrEqual(4.5)
            expect(contrast(over(theme.muted, under), under), `rótulo ${label}`).toBeGreaterThanOrEqual(4.5)
            // Destaque: texto pequeno só do meio para baixo; no alto, o ano (letra enorme)
            expect(contrast(over(theme.highlight, under), under), `destaque ${label}`).toBeGreaterThanOrEqual(y < 800 ? 3 : 4.5)
          }
        }
      }
    })
  }
})

it('cor para o canvas, com e sem transparência', () => {
  expect(css([1, 2, 3])).toBe('rgb(1, 2, 3)')
  expect(css([1, 2, 3, 0])).toBe('rgba(1, 2, 3, 0)')
})
