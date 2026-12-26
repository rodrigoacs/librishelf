import { drawBrand, drawCover, ellipsis, roundRect, SANS, SERIF, starPath, STORY_WIDTH, wrap } from './storyCanvas.js'
import { coverGrid, podium, podiumLimits } from './storyLayout.js'
import { css } from './storyTheme.js'

/**
 * Blocos da imagem da retrospectiva. Cada um mede com o canvas e devolve
 * { height } ou { min, max } (elástico, ver storyLayout.js) mais `draw(y, height)`.
 *   ink: { ctx, theme, cover(book) → imagem ou null }
 */
const LEFT = 80
const WIDTH = STORY_WIDTH - LEFT * 2
const RIGHT = LEFT + WIDTH
const CARD = { radius: 32, padX: 32, padY: 28 }
const LABEL = `400 28px ${SANS}`
const SHELF = 14

function put(ctx, text, x, y, { font, color, width, align = 'left' }) {
  ctx.font = font
  ctx.fillStyle = css(color)
  ctx.textAlign = align
  ctx.fillText(width ? ellipsis(ctx, text, width) : text, x, y)
  ctx.textAlign = 'left'
}

function measure(ctx, text, font) {
  ctx.font = font
  return ctx.measureText(text).width
}

/** Maior tamanho (até `size`) em que `text` cabe em `width`. */
function fitSize(ctx, text, size, width, fontOf, min = 24) {
  const wide = measure(ctx, text, fontOf(size))
  return wide <= width ? size : Math.max(min, Math.floor((size * width) / wide))
}

function card({ ctx, theme }, x, y, w, h) {
  roundRect(ctx, x, y, w, h, CARD.radius)
  ctx.fillStyle = css(theme.card)
  ctx.fill()
}

function star(ctx, theme, cx, cy, r) {
  starPath(ctx, cx, cy, r)
  ctx.fillStyle = css(theme.highlight)
  ctx.fill()
}

/** Visto de 26 px com o canto de baixo na linha de base. */
function check(ctx, theme, x, baseline) {
  ctx.beginPath()
  ctx.moveTo(x + 2, baseline - 10)
  ctx.lineTo(x + 9, baseline - 3)
  ctx.lineTo(x + 24, baseline - 20)
  ctx.strokeStyle = css(theme.highlight)
  ctx.lineWidth = 4
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.stroke()
}

const paintCover = ({ ctx, theme, cover }, book, box, angle = 0) =>
  drawCover(ctx, cover(book), book, box.x, box.y, box.w, box.h, angle, css(theme.shadow))

export function header({ ctx, theme }, { title, year, today }) {
  const yearFont = `700 216px ${SERIF}`
  const titleFont = `600 80px ${SERIF}`
  const titleWidth = WIDTH - measure(ctx, year, yearFont) - 32
  ctx.font = titleFont
  const lines = wrap(ctx, title, titleWidth, 2)
  return {
    height: today ? 206 : 156,
    draw(y) {
      const base = y + 150
      lines.forEach((line, i) => put(ctx, line, LEFT, base - (lines.length - 1 - i) * 82, { font: titleFont, color: theme.text }))
      put(ctx, year, RIGHT, base, { font: yearFont, color: theme.highlight, align: 'right' })
      if (today) put(ctx, today, LEFT, base + 52, { font: `400 30px ${SANS}`, color: theme.muted })
    }
  }
}

/** Capas em pé na prateleira. */
export function shelf(ink, { books }) {
  const { ctx, theme } = ink
  const { min, max } = podiumLimits(books.length)
  return {
    min: min + SHELF,
    max: max + SHELF,
    draw(y, height) {
      for (const box of podium(books.length, height - SHELF, WIDTH)) {
        paintCover(ink, books[box.index], { ...box, x: box.x + LEFT, y: box.y + y })
      }
      ctx.save()
      ctx.shadowColor = css(theme.shadow)
      ctx.shadowBlur = 28
      ctx.shadowOffsetY = 14
      roundRect(ctx, LEFT, y + height - SHELF, WIDTH, SHELF, 3)
      ctx.fillStyle = css(theme.highlight)
      ctx.fill()
      ctx.restore()
    }
  }
}

/** Uma linha da lista: título (até 2 linhas) e autor ao lado, se couber, ou embaixo. */
function bookRow(ctx, book, { compact, big }) {
  const titleSize = big ? 46 : 38
  const titleFont = `600 ${titleSize}px ${SERIF}`
  const authorFont = `400 ${big ? 32 : 28}px ${SANS}`
  const sideFont = `${book.rating ? 700 : 400} ${big ? 34 : 30}px ${SANS}`
  const side = book.rating ? String(book.rating) : book.when
  const sideWidth = side ? measure(ctx, side, sideFont) + (book.rating ? 42 : 0) + 32 : 0
  const width = WIDTH - sideWidth
  ctx.font = titleFont
  const lines = wrap(ctx, book.title, width, compact ? 1 : 2)
  const lineHeight = Math.round(titleSize * 1.2)

  let author = null
  if (!compact && book.authors) {
    const indent = measure(ctx, lines.at(-1), titleFont) + 18
    const beside = !big && indent + measure(ctx, book.authors, authorFont) <= width
    author = beside ? { x: indent, row: 0 } : { x: 0, row: big ? 42 : 36 }
  }
  const pad = compact ? 5 : big ? 20 : 8
  return {
    height: lines.length * lineHeight + (author?.row ?? 0) + pad * 2,
    draw(y, theme) {
      const base = y + pad + titleSize * 0.92
      lines.forEach((line, i) => put(ctx, line, LEFT, base + i * lineHeight, { font: titleFont, color: theme.text }))
      if (author) {
        put(ctx, book.authors, LEFT + author.x, base + (lines.length - 1) * lineHeight + author.row, { font: authorFont, color: theme.muted, width: width - author.x })
      }
      if (side) put(ctx, side, RIGHT - (book.rating ? 42 : 0), base, { font: sideFont, color: theme.highlight, align: 'right' })
      if (book.rating) star(ctx, theme, RIGHT - 17, base - titleSize * 0.29, big ? 17 : 15)
    }
  }
}

export function bookList({ ctx, theme }, { books }, { compact = false } = {}) {
  const rows = books.map(book => bookRow(ctx, book, { compact, big: books.length <= 3 }))
  return {
    height: rows.reduce((sum, row) => sum + row.height, 0),
    draw(y) {
      rows.forEach((row, i) => {
        if (i) {
          ctx.fillStyle = css(theme.line)
          ctx.fillRect(LEFT, y, WIDTH, 1)
        }
        row.draw(y, theme)
        y += row.height
      })
    }
  }
}

/** Cartão com um a três números lado a lado. */
export function statsCard(ink, { stats }) {
  const { ctx, theme } = ink
  const gap = 28
  const column = (WIDTH - CARD.padX * 2 - gap * (stats.length - 1)) / stats.length
  const noted = stats.some(stat => stat.note)
  const fontOf = size => `700 ${size}px ${SERIF}`
  return {
    height: noted ? 220 : 182,
    draw(y, height) {
      card(ink, LEFT, y, WIDTH, height)
      stats.forEach((stat, i) => {
        const x = LEFT + CARD.padX + i * (column + gap)
        put(ctx, stat.value, x, y + 96, { font: fontOf(fitSize(ctx, stat.value, 84, column, fontOf)), color: theme.text })
        put(ctx, stat.label, x, y + 142, { font: LABEL, color: theme.muted, width: column })
        if (!stat.note) return
        if (stat.check) check(ctx, theme, x, y + 180)
        const shift = stat.check ? 34 : 0
        put(ctx, stat.note, x + shift, y + 180, { font: LABEL, color: theme.highlight, width: column - shift })
      })
    }
  }
}

/** Barras dos doze meses; com `total`, o número do ano divide o cartão com elas. */
export function monthsCard(ink, { months }, total = null) {
  const { ctx, theme } = ink
  const max = Math.max(...months.counts)
  const top = total ? CARD.padY : CARD.padY + 46
  const bars = 130
  const totalFont = `700 132px ${SERIF}`
  const totalWidth = total ? Math.max(measure(ctx, total.value, totalFont), measure(ctx, total.label, LABEL)) + 56 : 0
  return {
    height: top + bars + 38 + CARD.padY,
    draw(y, height) {
      card(ink, LEFT, y, WIDTH, height)
      const left = LEFT + CARD.padX
      const floor = y + top + bars
      if (total) {
        put(ctx, total.value, left, floor - 4, { font: totalFont, color: theme.text })
        put(ctx, total.label, left, floor + 34, { font: LABEL, color: theme.muted })
      } else {
        put(ctx, months.label, left, y + CARD.padY + 24, { font: LABEL, color: theme.muted })
      }
      const area = WIDTH - CARD.padX * 2 - totalWidth
      const gap = 12
      const w = (area - gap * 11) / 12
      months.counts.forEach((count, i) => {
        const x = left + totalWidth + i * (w + gap)
        const h = count ? 24 + ((bars - 24) * count) / max : 8
        roundRect(ctx, x, floor - h, w, h, Math.min(6, h / 2))
        ctx.fillStyle = css(count ? theme.highlight : theme.faint)
        ctx.fill()
        put(ctx, months.letters[i], x + w / 2, floor + 34, { font: `400 24px ${SANS}`, color: count ? theme.text : theme.muted, align: 'center' })
      })
    }
  }
}

function authorCard(ink, author, x, w, { covers: maxCovers }) {
  const { ctx, theme } = ink
  const inner = w - CARD.padX * 2
  const coverW = 116
  const step = 72
  const longest = author.name.split(/\s+/).reduce((a, b) => (b.length > a.length ? b : a), '')
  const fontOf = size => `700 ${size}px ${SERIF}`
  // Nome comprido fica com menos capas ao lado, até nenhuma
  let books = author.books.slice(0, maxCovers)
  const coversWidth = () => (books.length ? coverW + (books.length - 1) * step + 24 : 0)
  while (books.length && measure(ctx, longest, fontOf(36)) > inner - coversWidth()) books = books.slice(0, -1)
  const textWidth = inner - coversWidth()
  const size = fitSize(ctx, longest, 46, textWidth, fontOf, 30)
  ctx.font = fontOf(size)
  const lines = wrap(ctx, author.name, textWidth, 2)

  return (y, height) => {
    card(ink, x, y, w, height)
    const left = x + CARD.padX
    lines.forEach((line, i) => put(ctx, line, left, y + CARD.padY + size * 0.86 + i * size * 1.1, { font: fontOf(size), color: theme.text }))
    put(ctx, author.label, left, y + height - CARD.padY - 46, { font: LABEL, color: theme.muted, width: textWidth })
    put(ctx, author.count, left, y + height - CARD.padY - 8, { font: LABEL, color: theme.highlight, width: textWidth })
    const coverH = coverW * 1.5
    ;[...books].reverse().forEach((book, i) => {
      const at = books.length - 1 - i
      const right = x + w - CARD.padX - coverW
      paintCover(ink, book, { x: right - (books.length - 1 - at) * step, y: y + (height - coverH) / 2, w: coverW, h: coverH })
    })
  }
}

function tagsCard(ink, tags, x, w, wide) {
  const { ctx, theme } = ink
  const font = `600 ${wide ? 38 : 33}px ${SANS}`
  const inner = w - CARD.padX * 2
  ctx.font = font
  const lines = wide ? wrap(ctx, tags.names.join('  ·  '), inner, 2) : tags.names
  return (y, height) => {
    card(ink, x, y, w, height)
    lines.forEach((line, i) => put(ctx, line, x + CARD.padX, y + CARD.padY + 32 + i * (wide ? 50 : 44), { font, color: theme.text, width: inner }))
    put(ctx, tags.label, x + CARD.padX, y + height - CARD.padY - 8, { font: LABEL, color: theme.muted, width: inner })
  }
}

/** Autor mais lido e categorias, lado a lado; sozinho, o cartão ocupa a largura toda. */
export function authorAndTags(ink, { author, tags }, { covers = true } = {}) {
  const both = author && tags
  const gap = 20
  const authorWidth = both ? 500 : WIDTH
  const parts = [
    author && authorCard(ink, author, LEFT, authorWidth, { covers: covers ? (both ? 2 : 3) : 0 }),
    tags && tagsCard(ink, tags, both ? LEFT + authorWidth + gap : LEFT, both ? WIDTH - authorWidth - gap : WIDTH, !both)
  ].filter(Boolean)
  return {
    height: both || (author && covers) ? 234 : 196,
    draw: (y, height) => parts.forEach(draw => draw(y, height))
  }
}

/** Grade de capas, levemente tortas. */
export function coversGrid(ink, { books }) {
  return {
    min: 420,
    max: 1240,
    draw(y, height) {
      coverGrid(books.length, WIDTH, height).forEach((box, i) => {
        paintCover(ink, books[i], { ...box, x: box.x + LEFT, y: box.y + y }, books.length > 1 ? ((i % 3) - 1) * 0.02 : 0)
      })
    }
  }
}

/** Linhas curtas "rótulo: valor" (modelo Capas). Categoria que não cabe inteira fica de fora. */
export function lines({ ctx, theme }, { author, tags }) {
  const rows = [author && [author.label, [author.name]], tags && [tags.label, tags.names]].filter(Boolean)
  const rowHeight = 56
  const labelFont = `400 32px ${SANS}`
  const valueFont = `600 36px ${SERIF}`
  return {
    height: rows.length * rowHeight,
    draw(y) {
      rows.forEach(([label, names], i) => {
        const base = y + i * rowHeight + 38
        const indent = measure(ctx, label, labelFont) + 20
        const width = WIDTH - indent
        let value = names[0]
        for (const name of names.slice(1)) {
          if (measure(ctx, `${value}, ${name}`, valueFont) > width) break
          value += `, ${name}`
        }
        put(ctx, label, LEFT, base, { font: labelFont, color: theme.muted })
        put(ctx, value, LEFT + indent, base, { font: valueFont, color: theme.text, width })
      })
    }
  }
}

/** O total de livros bem grande (modelo Números). */
export function hero({ ctx, theme }, { hero: total }) {
  const text = total.note ? 122 : 74
  const digits = 0.68 // altura do algarismo na Source Serif, em relação ao corpo
  const fontOf = size => `700 ${size}px ${SERIF}`
  return {
    min: 300,
    max: 520,
    draw(y, height) {
      const size = fitSize(ctx, total.value, Math.floor((height - text) / digits), WIDTH, fontOf)
      const base = y + height - text
      put(ctx, total.value, LEFT - size * 0.03, base, { font: fontOf(size), color: theme.text })
      put(ctx, total.label, LEFT, base + 64, { font: `600 52px ${SERIF}`, color: theme.text })
      if (!total.note) return
      if (total.check) check(ctx, theme, LEFT, base + 114)
      put(ctx, total.note, LEFT + (total.check ? 36 : 0), base + 114, { font: `400 34px ${SANS}`, color: theme.highlight })
    }
  }
}

export function goalCard(ink, { goal }) {
  const { ctx, theme } = ink
  return {
    height: 128,
    draw(y, height) {
      card(ink, LEFT, y, WIDTH, height)
      const left = LEFT + CARD.padX
      const right = RIGHT - CARD.padX
      put(ctx, goal.label, left, y + 56, { font: `600 32px ${SANS}`, color: theme.text })
      put(ctx, goal.value, right, y + 56, { font: `600 32px ${SANS}`, color: theme.highlight, align: 'right' })
      if (goal.check) check(ctx, theme, right - measure(ctx, goal.value, `600 32px ${SANS}`) - 36, y + 56)
      roundRect(ctx, left, y + 82, right - left, 18, 9)
      ctx.fillStyle = css(theme.faint)
      ctx.fill()
      roundRect(ctx, left, y + 82, Math.max(18, (right - left) * goal.ratio), 18, 9)
      ctx.fillStyle = css(theme.highlight)
      ctx.fill()
    }
  }
}

export function footer({ ctx, theme }, { address }) {
  return {
    height: 34,
    draw(y) {
      drawBrand(ctx, { x: LEFT, y: y + 28, color: css(theme.muted) })
      put(ctx, address, RIGHT, y + 28, { font: `600 30px ${SANS}`, color: theme.muted, align: 'right', width: WIDTH - 340 })
    }
  }
}
