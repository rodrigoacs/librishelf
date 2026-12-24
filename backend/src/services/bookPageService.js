import { db } from '../database/connection.js'
import { BOOK_PAGE_QUERIES as q } from '../database/queries.js'
import { bookKeyOf, parseBookKey } from '../utils/bookKey.js'
import { httpError } from '../utils/httpError.js'
import STATUS from '../utils/statusCodes.js'
import * as reviewService from './reviewService.js'

/**
 * Página pública de um livro: quantos leitores têm, nota média e resenhas.
 * Só conta quem tem biblioteca pública e participa da comunidade, e a página
 * só existe se alguém assim tem o livro. Sem login, as resenhas são as de
 * quem deixou a biblioteca aparecer em buscadores, porque o buscador vê a
 * mesma página que o visitante.
 */
const MIN_RATINGS = 3 // com menos, a média entregaria a nota de uma pessoa

export async function find(key, viewerId = null) {
  const parsed = parseBookKey(key)
  if (!parsed) return null
  const { rows: [row] } = await db.query(q.PAGE, [parsed.work, parsed.isbn13, viewerId])
  if (!row) return null
  const reviews = await reviewService.forBooks(row.ids, viewerId)
  return {
    // A chave preferida: quem chegou pelo ISBN de um livro com obra muda de endereço
    key: bookKeyOf({ work: row.work, isbn13: row.isbn13 }),
    title: row.title,
    authors: row.authors,
    cover: { bookId: row.sample_id, version: row.cover_version },
    readerCount: row.readers,
    finishedCount: row.finished,
    ratingCount: row.ratings,
    averageRating: row.ratings >= MIN_RATINGS ? row.average : null,
    reviews: reviews.items,
    reviewCount: reviews.total,
    // Sem nenhuma resenha que possa ir para buscadores, a página não vai
    indexable: reviews.indexable,
    viewer: viewerId ? { bookId: row.my_book_id, sourceId: row.source_id } : null
  }
}

export async function get(key, viewerId) {
  const page = await find(key, viewerId)
  if (!page) throw httpError('Livro não encontrado.', STATUS.NOT_FOUND, 'BOOK_NOT_FOUND')
  return page
}

/** Chave da página de um livro da estante, ou null se ela não existiria. */
export async function keyFor(bookId, { otherReaders }) {
  const { rows: [row] } = await db.query(q.KEY_OF, [bookId])
  return row && (row.listed || otherReaders) ? bookKeyOf({ work: row.ol_work_key, isbn13: row.isbn13 }) : null
}
