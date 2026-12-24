import { drawCoverGrid, drawFooter, ellipsis, loadCovers, PAD, SANS, SERIF, startStory, STORY_HEIGHT, STORY_WIDTH } from './storyCanvas.js'

/**
 * Desenha a imagem no `canvas` (1080×1920). `text` traz as frases prontas
 * (traduzidas) — quem chama decide o idioma:
 *   { title, subtitle, stats: [{ value, label }], highlights: [...], footer }
 */
export async function drawYearStory(canvas, { year, covers, text }) {
  const images = await loadCovers(covers)
  const { ctx, light } = await startStory(canvas)

  ctx.fillStyle = '#fff'
  ctx.font = `600 76px ${SERIF}`
  ctx.fillText(ellipsis(ctx, text.title, STORY_WIDTH - PAD * 2), PAD, 270)

  ctx.fillStyle = light
  ctx.font = `700 230px ${SERIF}`
  ctx.fillText(String(year), PAD - 8, 480)

  if (text.subtitle) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.65)'
    ctx.font = `400 34px ${SANS}`
    ctx.fillText(text.subtitle, PAD, 545)
  }

  // Números
  const stats = text.stats.slice(0, 3)
  const colWidth = (STORY_WIDTH - PAD * 2) / Math.max(1, stats.length)
  stats.forEach((stat, i) => {
    const x = PAD + i * colWidth
    ctx.fillStyle = '#fff'
    ctx.font = `700 ${stat.value.length > 5 ? 74 : 92}px ${SERIF}`
    ctx.fillText(ellipsis(ctx, stat.value, colWidth - 16), x, 690)
    ctx.fillStyle = 'rgba(255, 255, 255, 0.65)'
    ctx.font = `400 32px ${SANS}`
    ctx.fillText(ellipsis(ctx, stat.label, colWidth - 16), x, 738)
  })

  const coversBottom = drawCoverGrid(ctx, covers, images, 800)

  // Destaques
  let y = Math.max(coversBottom + 96, 1480)
  ctx.font = `400 38px ${SANS}`
  for (const line of text.highlights.slice(0, 3)) {
    if (y > STORY_HEIGHT - 140) break
    ctx.fillStyle = light
    ctx.fillText('●', PAD, y)
    ctx.fillStyle = '#fff'
    ctx.fillText(ellipsis(ctx, line, STORY_WIDTH - PAD * 2 - 52), PAD + 52, y)
    y += 62
  }

  drawFooter(ctx, text.footer)
}
