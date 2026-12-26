import { db } from "../database/connection.js"
import { LIBRARY_QUERIES as q, META_QUERIES } from "../database/queries.js"
import { resolvePagination } from "../utils/pagination.js"
import STATUS from "../utils/statusCodes.js"
import { parseNameList } from "../utils/nameList.js"
import { httpError } from "../utils/httpError.js"

const UNIQUE_VIOLATION = '23505'
const ISBN_CONSTRAINT = 'idx_books_isbn_user'

// Só a violação do índice de ISBN vira 409 "ISBN já existe". Antes qualquer
// 23505 (ex.: tag repetida no mesmo livro) aparecia como conflito de ISBN.
function toIsbnConflictError(err) {
  if (err.code === UNIQUE_VIOLATION && err.constraint === ISBN_CONSTRAINT) {
    return httpError('Você já tem um livro com este ISBN.', STATUS.CONFLICT, 'ISBN_TAKEN')
  }

  return err
}

/** Livros da pessoa com algum destes ISBN-13 ou obras do Open Library. */
export async function ownedAmong(userId, isbns, works) {
  return (await db.query(q.OWNED_AMONG, [userId, isbns, works])).rows
}

async function getAllBooksByUser(userId, filters = {}) {
  const {
    search,
    readState,
    readYear,
    readMonth,
    series,
    author,
    publisher,
    tags,
    isbnStatus,
    page = 1,
    limit = 20,
    sortField = 'recent',
    sortOrder = 'desc',
    withCounts = false
  } = filters

  let query = ' WHERE b.user_id = $1'

  const params = [userId]
  let paramIndex = 2

  if (readYear && readYear !== 'all') {
    // Lido no ano (e mês) em qualquer leitura — releituras incluídas.
    // Mês só vale junto com o ano (gráfico mensal do painel → biblioteca).
    let readingFilter = `EXTRACT(YEAR FROM r.finished_on) = $${paramIndex}`
    params.push(readYear)
    paramIndex++
    if (readMonth) {
      readingFilter += ` AND EXTRACT(MONTH FROM r.finished_on) = $${paramIndex}`
      params.push(readMonth)
      paramIndex++
    }
    query += ` AND EXISTS (SELECT 1 FROM librishelf.readings r WHERE r.book_id = b.id AND r.finished_on IS NOT NULL AND ${readingFilter})`
  }

  // Busca por título, ISBN, série, editora ou nome de qualquer autor do
  // livro. % e _ digitados valem como texto, não como curinga do ILIKE.
  if (search) {
    query += ` AND (
      b.title ILIKE $${paramIndex}
      OR b.isbn ILIKE $${paramIndex}
      OR b.series ILIKE $${paramIndex}
      OR EXISTS (
        SELECT 1 FROM librishelf.books_authors_link bal_s
        JOIN librishelf.authors a_s ON bal_s.author_id = a_s.id
        WHERE bal_s.book_id = b.id AND a_s.name ILIKE $${paramIndex}
      )
      OR EXISTS (
        SELECT 1 FROM librishelf.publishers p_s
        WHERE p_s.id = b.publisher_id AND p_s.name ILIKE $${paramIndex}
      )
    )`
    params.push(`%${String(search).replace(/[\\%_]/g, '\\$&')}%`)
    paramIndex++
  }

  if (parseNameList(author).length > 0) {
    const authorList = parseNameList(author)
    query += ` AND EXISTS (
      SELECT 1 FROM librishelf.books_authors_link bal 
      JOIN librishelf.authors a ON bal.author_id = a.id 
      WHERE bal.book_id = b.id AND a.name = ANY($${paramIndex})
    )`
    params.push(authorList)
    paramIndex++
  }

  if (parseNameList(publisher).length > 0) {
    const publisherList = parseNameList(publisher)
    query += ` AND p.name = ANY($${paramIndex})`
    params.push(publisherList)
    paramIndex++
  }

  if (parseNameList(tags).length > 0) {
    const tagsList = parseNameList(tags)
    query += ` AND EXISTS (
      SELECT 1 FROM librishelf.books_tags_link btl
      JOIN librishelf.tags t ON btl.tag_id = t.id
      WHERE btl.book_id = b.id AND t.name = ANY($${paramIndex})
    )`
    params.push(tagsList)
    paramIndex++
  }

  if (series) {
    query += ` AND lower(b.series) = lower($${paramIndex})`
    params.push(series)
    paramIndex++
  }

  // Livros com ISBN preenchido que não passa na validação (para o usuário corrigir).
  if (isbnStatus === 'invalid') {
    query += ` AND b.isbn IS NOT NULL AND btrim(b.isbn) <> '' AND b.isbn13 IS NULL`
  }

  // Quantos em cada status com os outros filtros e a busca (os botões de
  // status da Biblioteca): antes de o próprio status entrar no filtro.
  const counts = withCounts ? (await db.query(q.STATE_COUNTS + query, params)).rows[0] : undefined

  query = q.BASE_SELECT.replace('SELECT', 'SELECT COUNT(*) OVER() AS total_count,') + query

  if (readState === 'read' || readState === 'true') {
    query += ` AND b.read_date IS NOT NULL`
  } else if (readState === 'unread' || readState === 'false') {
    query += ` AND b.read_date IS NULL`
  } else if (readState === 'reading' || readState === 'want') {
    query += ` AND b.reading_status = $${paramIndex}`
    params.push(readState)
    paramIndex++
  }

  const sortMapping = {
    'title': 'b.title',
    'authors': 'authors',
    'pubDate': 'b.publication_date',
    'readDate': 'b.read_date',
    'rating': 'b.rating',
    'recent': 'b.id'
  }

  const dbSortField = Object.hasOwn(sortMapping, String(sortField)) ? sortMapping[sortField] : 'b.id'
  const dbSortOrder = sortOrder.toUpperCase() === 'ASC' ? 'ASC' : 'DESC'

  // Sem nota/data vai para o fim nas duas direções; b.id desempata (paginação estável).
  if (sortField === 'series') {
    // Série em ordem e, dentro dela, pelo número do volume.
    query += ` ORDER BY lower(b.series) ${dbSortOrder} NULLS LAST, b.series_index ${dbSortOrder} NULLS LAST, b.id ${dbSortOrder}`
  } else {
    query += ` ORDER BY ${dbSortField} ${dbSortOrder} NULLS LAST, b.id ${dbSortOrder}`
  }

  const { page: pageVal, limit: limitVal, offset } = resolvePagination(page, limit)

  query += ` LIMIT $${paramIndex} OFFSET $${paramIndex + 1}`
  params.push(limitVal, offset)

  const result = await db.query(query, params)
  const total = result.rows.length > 0 ? parseInt(result.rows[0].total_count) : 0

  return {
    page: pageVal,
    limit: limitVal,
    total: total,
    size: result.rows.length,
    result: result.rows,
    ...(counts && { counts })
  }
}

// Sempre escopado ao dono: não existe mais busca de livro só por id.
async function getBookByIdForUser(id, userId) {
  const result = await db.query(q.GET_BOOK_BY_ID_FOR_USER, [id, userId])
  return result.rows[0] || null
}

async function getRandomPublicBookIds(limit) {
  const result = await db.query(q.RANDOM_PUBLIC_BOOK_IDS, [limit])
  return result.rows.map(row => row.id)
}

async function findBookByIsbn(isbn, userId) {
  const result = await db.query(q.FIND_BY_ISBN, [isbn, userId])
  return result.rows[0] || null
}

// `client`: para rodar dentro da transação de quem chama
async function createBook(bookInfo, client = db) {
  const params = [
    bookInfo.title,
    bookInfo.pubDate,
    bookInfo.authors,
    bookInfo.publisher,
    bookInfo.tags,
    bookInfo.readDate,
    bookInfo.isbn,
    bookInfo.user_id,
    bookInfo.rating ?? null,
    bookInfo.olWorkKey ?? null,
    bookInfo.olEditionKey ?? null
  ]

  try {
    const result = await client.query(q.ADD_BOOK_FUNC, params)
    return result.rows[0].book_id
  } catch (err) {
    throw toIsbnConflictError(err)
  }
}

async function getCoverAccess(bookId) {
  const result = await db.query(q.COVER_ACCESS, [bookId])
  return result.rows[0] || null
}

/** Registra que o livro tem capa nova; devolve a versão (vai como ?v= na URL). */
async function markCover(bookId) {
  const result = await db.query(q.MARK_COVER, [bookId])
  return result.rows[0]?.cover_version ?? null
}

/** Grava as chaves do Open Library achadas pelo ISBN; true se o livro foi ligado agora. */
async function linkOpenLibrary(bookId, isbn13, { olWorkKey, olEditionKey }) {
  if (!olWorkKey) return false
  const { rowCount } = await db.query(q.LINK_OPEN_LIBRARY, [bookId, olWorkKey, olEditionKey, isbn13])
  return rowCount > 0
}

async function getBookOwner(bookId, client = db) {
  const result = await client.query(q.GET_OWNER, [bookId])
  return result.rows[0] || null
}

async function updateBook(bookId, bookInfo, client = db) {
  const pubDate = bookInfo.pubDate ?? null
  const readDate = bookInfo.readDate ?? null
  const params = [
    bookId,
    bookInfo.title,
    pubDate,
    bookInfo.authors,
    bookInfo.publisher,
    bookInfo.tags,
    readDate,
    bookInfo.isbn,
    bookInfo.rating ?? null,
    bookInfo.olWorkKey ?? null,
    bookInfo.olEditionKey ?? null
  ]

  try {
    await client.query(q.UPDATE_BOOK_FUNC, params)
    return true
  } catch (err) {
    throw toIsbnConflictError(err)
  }
}

async function deleteBookById(bookId) {
  await db.query(q.DELETE_BOOK, [bookId])
  return true
}

async function updateRating(bookId, rating) {
  const result = await db.query(q.UPDATE_RATING, [rating, bookId])
  return result.rows[0]?.rating ?? null
}



async function updateExtras(bookId, { series, seriesIndex, notes, pageCount = null }, client = db) {
  await client.query(q.UPDATE_EXTRAS, [series, seriesIndex, notes, pageCount, bookId])
}

async function getExtras(bookId, client = db) {
  const result = await client.query(q.GET_EXTRAS, [bookId])
  return result.rows[0] ?? null
}

async function getSeriesByUser(userId) {
  const result = await db.query(q.SERIES_BY_USER, [userId])
  return result.rows
}

async function filterOwnedIds(userId, ids) {
  const result = await db.query(q.OWNED_IDS, [userId, ids])
  return result.rows.map(row => row.id)
}



async function batchAddTag(userId, ids, tagName) {
  const { rows } = await db.query(q.ENSURE_TAG, [tagName, userId])
  const result = await db.query(q.BATCH_ADD_TAG, [ids, rows[0].id])
  return result.rowCount
}

async function batchRemoveTag(userId, ids, tagName) {
  const result = await db.query(q.BATCH_REMOVE_TAG, [ids, userId, tagName])
  return result.rowCount
}

async function batchDelete(ids) {
  const result = await db.query(q.BATCH_DELETE, [ids])
  return result.rowCount
}

async function touchBook(bookId) {
  await db.query(META_QUERIES.TOUCH_BOOK, [bookId])
}

async function pruneUserNames(userId) {
  await db.query(q.PRUNE_USER_NAMES, [userId])
}


export {
  getAllBooksByUser,
  getBookByIdForUser,
  getRandomPublicBookIds,
  findBookByIsbn,
  createBook,
  getBookOwner,
  getCoverAccess,
  updateBook,
  deleteBookById,
  updateRating,
  updateExtras,
  getExtras,
  getSeriesByUser,
  filterOwnedIds,
  batchAddTag,
  batchRemoveTag,
  batchDelete,
  pruneUserNames,
  touchBook,
  markCover,
  linkOpenLibrary
}