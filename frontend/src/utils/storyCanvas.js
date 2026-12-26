import { IS_APP } from '../config/app.js'
import { coverUrl } from './covers.js'
import { css, storyTheme } from './storyTheme.js'
import { tagColorName } from './tagColors.js'

/**
 * Peças das imagens para stories (1080×1920, 9:16), desenhadas no navegador
 * com <canvas>: nada vai para o servidor. As capas vêm da mesma origem
 * (/api/uploads), então o canvas não fica "sujo" e dá para exportar.
 *   https://developer.mozilla.org/docs/Web/API/HTMLCanvasElement/toBlob
 */
export const STORY_WIDTH = 1080
export const STORY_HEIGHT = 1920

export const SERIF = '"Source Serif 4 Variable", "Source Serif 4", Georgia, serif'
export const SANS = '"Inter Variable", Inter, system-ui, sans-serif'
export const PAD = 96
// Abaixo da foto e do nome do perfil, que o Instagram põe por cima do story
const BRAND_TOP = 190

// Cores das capas desenhadas (as do tema escuro, iguais às do app)
const COVER_RGB = {
  red: [255, 75, 120],
  green: [169, 255, 84],
  blue: [58, 134, 255],
  purple: [141, 120, 250],
  yellow: [253, 212, 87],
  orange: [255, 138, 80]
}

const mix = (rgb, amount) => `rgb(${rgb.map(c => Math.round(c * amount)).join(', ')})`

/** Uma das cores do app ('blue'…) ou, sem nome, a de destaque da pessoa, como [r, g, b]. */
export function accentRgb(name = '') {
  const raw = getComputedStyle(document.documentElement).getPropertyValue(`--${name || 'main'}-solid-rgb`)
  const parts = raw.split(',').map(part => Number(part.trim()))
  return parts.length === 3 && parts.every(Number.isFinite) ? parts : [37, 99, 235]
}

async function loadFonts() {
  if (!globalThis.document?.fonts?.load) return
  await Promise.all([
    document.fonts.load(`700 120px ${SERIF}`),
    document.fonts.load(`600 60px ${SERIF}`),
    document.fonts.load(`400 32px ${SANS}`),
    document.fonts.load(`700 32px ${SANS}`)
  ]).catch(() => {})
}

function loadImage(src) {
  return new Promise(resolve => {
    const image = new Image()
    image.decoding = 'async'
    // No app a capa vem de outra origem: sem CORS o canvas não deixaria exportar
    if (IS_APP) image.crossOrigin = 'anonymous'
    image.onload = () => resolve(image)
    image.onerror = () => resolve(null)
    image.src = src
  })
}

/** Capa enviada (AVIF, depois JPG) ou null para desenhar uma (cover_version null = nem tenta). */
async function loadCover(bookId, version) {
  const avif = coverUrl(bookId, version)
  if (!avif) return null
  return (await loadImage(avif)) || loadImage(avif.replace('.avif', '.jpg'))
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

/** Quebra o texto em linhas que cabem em `width`; a última leva "…" se sobrar. */
export function wrap(ctx, text, width, maxLines) {
  const words = String(text || '').split(/\s+/).filter(Boolean)
  const lines = []
  let line = ''
  for (const word of words) {
    const test = line ? `${line} ${word}` : word
    if (ctx.measureText(test).width <= width || !line) line = test
    else {
      lines.push(line)
      line = word
    }
  }
  if (line) lines.push(line)
  if (lines.length > maxLines) {
    lines.length = maxLines
    lines[maxLines - 1] = ellipsis(ctx, `${lines[maxLines - 1]}…`, width)
  }
  return lines.map(l => ellipsis(ctx, l, width))
}

export function ellipsis(ctx, text, width) {
  if (ctx.measureText(text).width <= width) return text
  let cut = text
  while (cut.length > 1 && ctx.measureText(`${cut}…`).width > width) cut = cut.slice(0, -1)
  return `${cut.replace(/[\s.,;:…]+$/, '')}…`
}

/** Estrela de cinco pontas com raio `r`, pronta para fill(). */
export function starPath(ctx, cx, cy, r) {
  ctx.beginPath()
  for (let i = 0; i < 10; i++) {
    const angle = -Math.PI / 2 + (i * Math.PI) / 5
    const radius = i % 2 ? r * 0.42 : r
    ctx.lineTo(cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius)
  }
  ctx.closePath()
}

export function drawCover(ctx, image, book, x, y, w, h, angle, shadow = 'rgba(0, 0, 0, 0.5)') {
  ctx.save()
  ctx.translate(x + w / 2, y + h / 2)
  ctx.rotate(angle)
  ctx.translate(-w / 2, -h / 2)
  ctx.shadowColor = shadow
  ctx.shadowBlur = 40
  ctx.shadowOffsetY = 18
  roundRect(ctx, 0, 0, w, h, Math.min(12, w * 0.06))
  ctx.fillStyle = '#222'
  ctx.fill()
  ctx.shadowColor = 'transparent'
  ctx.clip()

  if (image) {
    // "cover": preenche o retângulo sem distorcer
    const scale = Math.max(w / image.width, h / image.height)
    const iw = image.width * scale
    const ih = image.height * scale
    ctx.drawImage(image, (w - iw) / 2, (h - ih) / 2, iw, ih)
  } else {
    const rgb = COVER_RGB[tagColorName(book.title || book.authors)] || COVER_RGB.blue
    const gradient = ctx.createLinearGradient(0, 0, 0, h)
    gradient.addColorStop(0, mix(rgb, 0.78))
    gradient.addColorStop(1, mix(rgb, 0.38))
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, w, h)
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)'
    ctx.lineWidth = 2
    ctx.strokeRect(14, 14, w - 28, h - 28)
    ctx.fillStyle = '#fff'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'top'
    ctx.font = `700 ${Math.round(w * 0.12)}px ${SERIF}`
    const lines = wrap(ctx, book.title, w - 56, 5)
    lines.forEach((line, i) => ctx.fillText(line, w / 2, 40 + i * w * 0.145))
    if (book.authors) {
      ctx.font = `400 ${Math.round(w * 0.065)}px ${SANS}`
      ctx.fillStyle = 'rgba(255, 255, 255, 0.85)'
      ctx.fillText(ellipsis(ctx, book.authors, w - 56), w / 2, h - 40 - w * 0.07)
    }
  }
  ctx.restore()
}

/** Tela pronta para desenhar: fontes, tamanho e fundo → { ctx, theme }. */
export async function startCanvas(canvas, { accent = '', background = 'dark' } = {}) {
  await loadFonts()
  canvas.width = STORY_WIDTH
  canvas.height = STORY_HEIGHT
  const ctx = canvas.getContext('2d')
  const theme = storyTheme(accentRgb(accent), background)
  drawBackground(ctx, theme)
  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'
  return { ctx, theme }
}

/** O mesmo com o fundo escuro e a marca no alto (livro, resenha e lista) → { ctx, light }. */
export async function startStory(canvas) {
  const { ctx, theme } = await startCanvas(canvas)
  drawBrand(ctx, { y: BRAND_TOP })
  return { ctx, light: css(theme.highlight) }
}

/** Imagens das capas; com `cache` (Map), as já carregadas não são buscadas de novo. */
export function loadCovers(covers, cache = new Map()) {
  return Promise.all(covers.map(({ bookId, coverVersion }) => {
    const key = `${bookId}:${coverVersion}`
    if (!cache.has(key)) cache.set(key, loadCover(bookId, coverVersion))
    return cache.get(key)
  }))
}

function drawBackground(ctx, theme) {
  const clear = ([r, g, b]) => css([r, g, b, 0])
  ctx.fillStyle = css(theme.base)
  ctx.fillRect(0, 0, STORY_WIDTH, STORY_HEIGHT)
  // Brilho no alto, à direita, e um tom mais forte no pé
  const glow = ctx.createRadialGradient(STORY_WIDTH * 0.8, 0, 50, STORY_WIDTH * 0.8, 0, 1300)
  glow.addColorStop(0, css(theme.glow))
  glow.addColorStop(1, clear(theme.glow))
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, STORY_WIDTH, STORY_HEIGHT)
  const floor = ctx.createLinearGradient(0, STORY_HEIGHT * 0.55, 0, STORY_HEIGHT)
  floor.addColorStop(0, clear(theme.floor))
  floor.addColorStop(1, css(theme.floor))
  ctx.fillStyle = floor
  ctx.fillRect(0, 0, STORY_WIDTH, STORY_HEIGHT)
}

/** Marca: LIBRI sem serifa + SHELF serifado, como no app. Sem `x`, no meio. */
export function drawBrand(ctx, { x: left, y, color = 'rgba(255, 255, 255, 0.7)' }) {
  ctx.fillStyle = color
  ctx.letterSpacing = '6px'
  ctx.font = `800 30px ${SANS}`
  const libriWidth = ctx.measureText('LIBRI').width
  // SHELF na mesma altura de maiúscula do LIBRI (o canvas não tem
  // font-size-adjust): mede o "H" nas duas fontes e corrige o tamanho
  const libriCap = ctx.measureText('H').actualBoundingBoxAscent
  ctx.font = `700 30px ${SERIF}`
  const shelfCap = ctx.measureText('H').actualBoundingBoxAscent
  const shelfFont = `700 ${(shelfCap > 0 ? (30 * libriCap) / shelfCap : 30).toFixed(1)}px ${SERIF}`
  ctx.font = shelfFont
  const x = left ?? (STORY_WIDTH - libriWidth - ctx.measureText('SHELF').width) / 2
  ctx.fillText('SHELF', x + libriWidth, y)
  ctx.font = `800 30px ${SANS}`
  ctx.fillText('LIBRI', x, y)
  ctx.letterSpacing = '0px'
}

/** Até 6 capas, em duas fileiras levemente tortas, a partir de `top` → onde terminam. */
export function drawCoverGrid(ctx, covers, images, top) {
  const shown = covers.slice(0, 6)
  const perRow = shown.length <= 3 ? shown.length : 3
  const rows = Math.ceil(shown.length / Math.max(1, perRow))
  const coverW = rows === 1 ? 270 : 230
  const coverH = Math.round(coverW * 1.5)
  const gap = 40
  shown.forEach((book, i) => {
    const row = Math.floor(i / perRow)
    const inRow = Math.min(perRow, shown.length - row * perRow)
    const col = i - row * perRow
    const rowWidth = inRow * coverW + (inRow - 1) * gap
    const x = (STORY_WIDTH - rowWidth) / 2 + col * (coverW + gap)
    const y = top + row * (coverH + 44)
    const angle = ((i % 3) - 1) * 0.035
    drawCover(ctx, images[i], book, x, y, coverW, coverH, angle)
  })
  return top + rows * coverH + (rows - 1) * 44
}

/** Endereço no pé da imagem. */
export function drawFooter(ctx, text) {
  ctx.fillStyle = 'rgba(255, 255, 255, 0.6)'
  ctx.font = `700 30px ${SANS}`
  ctx.textAlign = 'center'
  ctx.fillText(text, STORY_WIDTH / 2, STORY_HEIGHT - 64)
  ctx.textAlign = 'left'
}

export function canvasToBlob(canvas) {
  return new Promise((resolve, reject) => {
    canvas.toBlob(blob => (blob ? resolve(blob) : reject(new Error('toBlob'))), 'image/png')
  })
}
