import { loadCovers, startCanvas } from './storyCanvas.js'
import { stack } from './storyLayout.js'
import { authorAndTags, bookList, coversGrid, footer, goalCard, header, hero, lines, monthsCard, shelf, statsCard } from './yearStoryBlocks.js'

// O Instagram cobre o alto (foto e nome do perfil) e o pé (responder) do story
const TOP = 196
const BOTTOM = 1824

const MODELS = {
  /** Prateleira, lista dos livros e cartões. */
  summary(ink, content, { compact }) {
    const { books, titles, stats, months, author, tags } = content
    // Um número só fica melhor ao lado dos meses que sozinho num cartão
    const total = stats.length === 1 && months ? stats[0] : null
    return [
      books.length && shelf(ink, content),
      titles && books.length && bookList(ink, content, { compact }),
      stats.length && !total && statsCard(ink, content),
      months && monthsCard(ink, content, total),
      (author || tags) && authorAndTags(ink, content)
    ]
  },

  /** As capas do ano, grandes. */
  covers(ink, content) {
    const { books, stats, author, tags } = content
    return [
      stats.length && statsCard(ink, content),
      books.length && coversGrid(ink, content),
      (author || tags) && lines(ink, content)
    ]
  },

  /** Sem livros: para quem quer mostrar o ano, mas não o que leu. */
  numbers(ink, content) {
    const { stats, goal, months, author, tags } = content
    return [
      hero(ink, content),
      goal && goalCard(ink, content),
      stats.length && statsCard(ink, content),
      months && monthsCard(ink, content),
      (author || tags) && authorAndTags(ink, content, { covers: false })
    ]
  }
}

/** Blocos já com lugar → [{ y, height, draw }]. Com muita coisa ligada, a lista encolhe para uma linha por livro. */
export function composeYearStory(ink, content) {
  let blocks
  let placed
  for (const compact of [false, true]) {
    blocks = [header(ink, content), ...MODELS[content.model](ink, content, { compact }).filter(Boolean), footer(ink, content)]
    placed = stack(blocks, { top: TOP, bottom: BOTTOM, minGap: compact ? 22 : 32 })
    if (placed.fits) break
  }
  return blocks.map((block, i) => ({ ...placed.items[i], draw: block.draw }))
}

/**
 * Desenha a imagem no `canvas` (1080×1920).
 *   content: ver yearStoryContent.js (textos já traduzidos)
 *   background: 'dark' | 'light' | 'color'; accent: nome da cor ou '' (a do app)
 *   cache: Map das capas já carregadas, para redesenhar na hora
 */
export async function drawYearStory(canvas, { content, background, accent, cache = new Map() }) {
  const books = [...content.books, ...(content.author?.books ?? [])]
  const images = await loadCovers(books, cache)
  const imageOf = new Map(books.map((book, i) => [book.bookId, images[i]]))
  const { ctx, theme } = await startCanvas(canvas, { accent, background })
  const ink = { ctx, theme, cover: book => imageOf.get(book.bookId) ?? null }
  for (const block of composeYearStory(ink, content)) block.draw(block.y, block.height)
}
