import { drawCover, drawCoverGrid, drawFooter, ellipsis, loadCovers, PAD, SANS, SERIF, startStory, STORY_HEIGHT, STORY_WIDTH, wrap } from './storyCanvas.js'

const WIDTH = STORY_WIDTH - PAD * 2
const CENTER = STORY_WIDTH / 2
const STAR = 34 // raio
const STARS = 5

/** Texto da resenha para caber na imagem: uma linha só, sem quebras. */
export function quoteOf(body, max = 260) {
  const text = String(body || '').replace(/\s+/g, ' ').trim()
  if (text.length <= max) return text
  const cut = text.slice(0, max)
  return `${cut.slice(0, Math.max(cut.lastIndexOf(' '), max / 2)).replace(/[\s.,;:]+$/, '')}…`
}

function starPath(ctx, cx, cy, r) {
  ctx.beginPath()
  for (let i = 0; i < 10; i++) {
    const angle = -Math.PI / 2 + (i * Math.PI) / 5
    const radius = i % 2 ? r * 0.42 : r
    ctx.lineTo(cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius)
  }
  ctx.closePath()
}

/** Cinco estrelas centradas em `y`; a parte cheia segue a nota (4,5 = meia na última). */
function drawStars(ctx, rating, y) {
  const step = STAR * 2 + 16
  const left = CENTER - (step * (STARS - 1)) / 2
  for (let i = 0; i < STARS; i++) {
    const cx = left + i * step
    starPath(ctx, cx, y, STAR)
    ctx.fillStyle = 'rgba(255, 255, 255, 0.22)'
    ctx.fill()
    const part = Math.min(1, Math.max(0, rating - i))
    if (!part) continue
    ctx.save()
    ctx.beginPath()
    ctx.rect(cx - STAR, y - STAR, STAR * 2 * part, STAR * 2)
    ctx.clip()
    starPath(ctx, cx, y, STAR)
    ctx.fillStyle = '#fdd457'
    ctx.fill()
    ctx.restore()
  }
}

function centered(ctx, lines, y, lineHeight) {
  lines.forEach((line, i) => ctx.fillText(line, CENTER, y + i * lineHeight))
  return y + lines.length * lineHeight
}

/**
 * Imagem de um livro (terminado ou resenhado) ou de uma lista. `text` já vem
 * traduzido:
 *   { covers: [{ bookId, coverVersion, title, authors }], rating?,
 *     text: { kicker, title, subtitle?, quote?, by?, footer } }
 * Uma capa só = grande, no meio; várias = grade da lista.
 */
export async function drawShareStory(canvas, { covers, grid = false, rating = null, text }) {
  const images = await loadCovers(covers.slice(0, 6))
  const { ctx, light } = await startStory(canvas, { centered: true })

  ctx.textAlign = 'center'
  ctx.fillStyle = light
  ctx.font = `600 44px ${SANS}`
  ctx.fillText(ellipsis(ctx, text.kicker, WIDTH), CENTER, 270)

  // Com trecho da resenha a capa cede espaço para o texto
  let y
  if (grid) {
    y = drawCoverGrid(ctx, covers, images, 370)
  } else {
    const height = text.quote ? 660 : 840
    const width = Math.round(height / 1.5)
    drawCover(ctx, images[0], covers[0], CENTER - width / 2, 340, width, height, 0)
    y = 340 + height
  }

  ctx.textAlign = 'center'
  ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = '#fff'
  ctx.font = `700 70px ${SERIF}`
  y = centered(ctx, wrap(ctx, text.title, WIDTH, 2), y + 120, 80)

  if (text.subtitle) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.7)'
    ctx.font = `400 38px ${SANS}`
    ctx.fillText(ellipsis(ctx, text.subtitle, WIDTH), CENTER, y - 12)
    y += 50
  }
  if (rating) {
    drawStars(ctx, rating, y + 26)
    y += 96
  }
  if (text.quote) {
    ctx.fillStyle = '#fff'
    ctx.font = `400 42px ${SERIF}`
    const room = Math.max(1, Math.floor((STORY_HEIGHT - 200 - (y + 40)) / 58))
    // Aspas depois de cortar: fecham mesmo quando o trecho termina em "…"
    const lines = wrap(ctx, text.quote, WIDTH - 40, Math.min(6, room))
    lines[0] = `“${lines[0]}`
    lines[lines.length - 1] += '”'
    centered(ctx, lines, y + 40, 58)
  }
  if (text.by) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.7)'
    ctx.font = `600 34px ${SANS}`
    ctx.fillText(ellipsis(ctx, text.by, WIDTH), CENTER, STORY_HEIGHT - 124)
  }
  drawFooter(ctx, text.footer)
}
