/**
 * Contas do encaixe das imagens para stories (sem canvas, com teste).
 *
 * Bloco: { height } fixo ou { min, max } elástico (as capas, o número grande),
 * que fica com o espaço que os outros não usam.
 */
const clamp = (value, min, max) => Math.min(max, Math.max(min, value))
const COVER_RATIO = 1.5

/**
 * Empilha os blocos entre `top` e `bottom`: o primeiro no alto, o último no pé
 * e os do meio com respiros iguais. Sobrando muito espaço o respiro para em
 * `maxGap` e o miolo fica centrado.
 * → { items: [{ y, height }], fits } (fits = o elástico coube no mínimo dele)
 */
export function stack(blocks, { top, bottom, minGap = 32, maxGap = 96 }) {
  const gaps = blocks.length - 1
  const fixed = blocks.reduce((sum, block) => sum + (block.height ?? 0), 0)
  const room = bottom - top - fixed - gaps * minGap
  const elastic = blocks.filter(block => block.height === undefined)
  const wanted = elastic.length ? room / elastic.length : 0
  const heights = blocks.map(block => block.height ?? clamp(wanted, block.min, block.max))
  const spare = bottom - top - heights.reduce((sum, height) => sum + height, 0)
  const gap = clamp(spare / Math.max(1, gaps), 0, maxGap)
  const offset = Math.max(0, spare - gap * gaps) / 2

  let y = top
  const items = heights.map((height, i) => {
    if (i === 1) y += offset
    const isLast = i > 0 && i === heights.length - 1
    const item = { y: isLast ? bottom - height : y, height }
    y += height + gap
    return item
  })
  return { items, fits: room >= elastic.reduce((sum, block) => sum + block.min, 0) }
}

// Larguras e ordem na prateleira: o primeiro livro no meio, os outros saindo por trás
const PODIUM = {
  1: { widths: [506], order: [0], min: 420, max: 1000 },
  2: { widths: [416, 380], order: [0, 1], min: 300, max: 720 },
  3: { widths: [416, 310, 310], order: [1, 0, 2], min: 300, max: 720 },
  4: { widths: [310, 250, 250, 190], order: [3, 1, 0, 2], min: 210, max: 560 },
  5: { widths: [284, 216, 216, 160, 160], order: [3, 1, 0, 2, 4], min: 200, max: 540 }
}

export const podiumLimits = count => ({ min: PODIUM[count].min, max: PODIUM[count].max })

/** Capas em pé na prateleira, da de trás para a da frente → [{ index, x, y, w, h }] (y a partir do alto). */
export function podium(count, height, width) {
  const { widths, order } = PODIUM[count]
  const scale = height / (widths[0] * COVER_RATIO)
  const sizes = widths.map(w => w * scale)
  const total = sizes.reduce((sum, w) => sum + w, 0)
  const overlap = count > 1 ? Math.max(0, (total - width) / (count - 1)) : 0
  let x = (width - (total - overlap * (count - 1))) / 2
  const covers = order.map(index => {
    const w = sizes[index]
    const h = w * COVER_RATIO
    const cover = { index, x, y: height - h, w, h }
    x += w - overlap
    return cover
  })
  return covers.sort((a, b) => b.index - a.index)
}

/** Grade com as maiores capas que cabem; a última fileira fica centrada → [{ x, y, w, h }]. */
export function coverGrid(count, width, height, gap = 32) {
  let best = null
  for (let cols = 1; cols <= count; cols++) {
    const rows = Math.ceil(count / cols)
    const w = Math.min((width - gap * (cols - 1)) / cols, (height - gap * (rows - 1)) / rows / COVER_RATIO)
    if (!best || w > best.w) best = { cols, rows, w }
  }
  const { cols, rows, w } = best
  const h = w * COVER_RATIO
  const top = (height - (rows * h + (rows - 1) * gap)) / 2
  return Array.from({ length: count }, (_, i) => {
    const row = Math.floor(i / cols)
    const inRow = Math.min(cols, count - row * cols)
    const left = (width - (inRow * w + (inRow - 1) * gap)) / 2
    return { x: left + (i - row * cols) * (w + gap), y: top + row * (h + gap), w, h }
  })
}
