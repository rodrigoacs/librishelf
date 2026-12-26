/**
 * Cores das imagens para stories, a partir da cor de destaque [r, g, b] e do
 * fundo: escuro (o de sempre), claro ou colorido. Cada cor é [r, g, b] ou
 * [r, g, b, alfa]; `css()` dá o texto que o canvas entende.
 * O teste confere o contraste dos textos nas nove cores do app.
 */
const WHITE = [255, 255, 255]
const BLACK = [0, 0, 0]
const INK = [23, 23, 26]

export const css = ([r, g, b, a = 1]) => (a === 1 ? `rgb(${r}, ${g}, ${b})` : `rgba(${r}, ${g}, ${b}, ${a})`)

const blend = (rgb, to, amount) => rgb.map((c, i) => Math.round(c + (to[i] - c) * amount))

const THEMES = {
  dark: accent => ({
    base: [14, 14, 17],
    glow: [...accent, 0.75], // no alto, à direita
    floor: [...accent, 0.22], // no pé
    text: WHITE,
    muted: [...WHITE, 0.78],
    highlight: blend(accent, WHITE, 0.5),
    line: [...WHITE, 0.16],
    card: [...WHITE, 0.09],
    faint: [...WHITE, 0.22],
    shadow: [...BLACK, 0.5]
  }),
  light: accent => ({
    base: [250, 249, 246],
    glow: [...accent, 0.26],
    floor: [...accent, 0.12],
    text: INK,
    muted: [...INK, 0.76],
    highlight: blend(accent, BLACK, 0.28),
    line: [...INK, 0.16],
    card: [...WHITE, 0.7],
    faint: [...INK, 0.16],
    shadow: [...BLACK, 0.3]
  }),
  color: accent => ({
    base: blend(accent, BLACK, 0.5),
    glow: [...blend(accent, BLACK, 0.16), 1],
    floor: [...BLACK, 0.2],
    text: WHITE,
    muted: [...WHITE, 0.9],
    highlight: blend(accent, WHITE, 0.88),
    line: [...WHITE, 0.24],
    card: [...BLACK, 0.2],
    faint: [...WHITE, 0.28],
    shadow: [...BLACK, 0.4]
  })
}

export function storyTheme(accent, background = 'dark') {
  return (THEMES[background] ?? THEMES.dark)(accent)
}
