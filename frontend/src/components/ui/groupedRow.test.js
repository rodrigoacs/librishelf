import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

/**
 * Contraste da linha agrupada (Conta, Planos, Início…) com o mouse em cima:
 * texto, ajuda e linha vermelha com 4,5:1 (WCAG 1.4.3) em todos os temas. Lê
 * as cores de main.css e palettes.css e o fundo do próprio GroupedRow.
 */
const read = path => readFileSync(new URL(path, import.meta.url), 'utf8')
const css = `${read('../../assets/main.css')}\n${read('../../assets/palettes.css')}`.replace(/\/\*[\s\S]*?\*\//g, '')

/** Variáveis de cor em hexadecimal de todos os blocos com este seletor */
function colors(selector) {
  const found = {}
  for (const [, selectors, body] of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    if (selectors.trim() !== selector) continue
    for (const [, name, value] of body.matchAll(/(--[\w-]+):\s*(#[0-9a-f]{6})\b/gi)) found[name] = value
  }
  return found
}

const dark = colors(':root')
const light = { ...dark, ...colors('[data-theme="light"]') }
const palette = (name, base) => ({ ...base, ...colors(`:root[data-palette="${name}"]`) })
const THEMES = {
  escuro: dark,
  claro: light,
  papel: palette('paper', light),
  'preto total': palette('amoled', dark),
  ardósia: palette('slate', dark),
  floresta: palette('forest', dark)
}

function luminance(hex) {
  const [r, g, b] = [1, 3, 5]
    .map(start => parseInt(hex.slice(start, start + 2), 16) / 255)
    .map(channel => (channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
function contrast(a, b) {
  const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (high + 0.05) / (low + 0.05)
}

describe('linha agrupada com o mouse em cima', () => {
  const hover = read('./GroupedRow.vue').match(/\.interactive:hover[^{]*\{\s*background: var\((--[\w-]+)\)/)[1]

  it.each(Object.entries(THEMES))('tema %s: 4,5:1 ou mais', (name, theme) => {
    for (const text of ['--text-primary', '--text-secondary', '--danger']) {
      expect(theme[text], text).toMatch(/^#/)
      expect(contrast(theme[text], theme[hover]), `${text} em ${hover}`).toBeGreaterThanOrEqual(4.5)
    }
  })
})
