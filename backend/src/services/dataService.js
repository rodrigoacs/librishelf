import { preferences as pushPreferences } from './pushService.js'
import { db } from '../database/connection.js'
import { DATA_QUERIES as q, REVIEW_QUERIES, LIST_QUERIES } from '../database/queries.js'
import * as libraryRepository from '../repositories/libraryRepository.js'
import { transaction } from '../repositories/proGrantRepository.js'
import { normalizeBookInput } from './libraryService.js'
import * as readingService from './readingService.js'
import * as vanguardaService from './vanguardaService.js'
import * as collectionService from './collectionService.js'
import * as profilePageService from './profilePageService.js'
import { csvToObjects, readHeader, toCsv } from '../utils/csv.js'
import { normalizeIsbn13 } from '../utils/isbn.js'
import STATUS from '../utils/statusCodes.js'
import logger from '../utils/logger.js'
import { httpError } from '../utils/httpError.js'
import { PUB_MIN_YEAR, PUB_MAX_YEAR, READ_MIN_YEAR } from '../utils/bookFields.js'

/**
 * Seus dados: exportar tudo (JSON ou CSV) e importar livros de um CSV — do
 * Goodreads ou o próprio CSV exportado pelo Librishelf.
 */

// Exportar
/** Colunas do CSV do Librishelf (também aceitas na importação). */
export const CSV_COLUMNS = [
  'title', 'authors', 'publisher', 'isbn', 'tags', 'rating', 'status', 'read_date',
  'started_at', 'publication_date', 'series', 'volume', 'notes', 'added_at',
  // Releituras: todas as datas de fim, da mais antiga para a mais recente
  'read_dates', 'pages',
  // Resenha (texto, spoiler 'yes'/vazio, public/followers)
  'review', 'review_spoiler', 'review_visibility'
]

// Vários nomes numa célula: separados por "; " (nome de autor pode ter vírgula).
const LIST_SEPARATOR = '; '

async function loadExport(userId) {
  const [user, goals, books, lists] = await Promise.all([
    db.query(q.EXPORT_USER, [userId]),
    db.query(q.EXPORT_GOALS, [userId]),
    db.query(q.EXPORT_BOOKS, [userId]),
    db.query(LIST_QUERIES.EXPORT, [userId])
  ])
  if (!user.rows[0]) throw httpError('Usuário não encontrado.', STATUS.NOT_FOUND, 'USER_NOT_FOUND')
  return { user: user.rows[0], goals: goals.rows, books: books.rows, lists: lists.rows }
}

/** Seguir, bloqueios, curtidas e denúncias da pessoa (só no JSON). */
async function loadSocial(userId) {
  const [follows, blocks, likes, reports, postLikes, comments, updates, postReports] = await Promise.all([
    db.query(q.EXPORT_FOLLOWS, [userId]),
    db.query(q.EXPORT_BLOCKS, [userId]),
    db.query(q.EXPORT_LIKES, [userId]),
    db.query(q.EXPORT_REPORTS, [userId]),
    db.query(q.EXPORT_POST_LIKES, [userId]),
    db.query(q.EXPORT_COMMENTS, [userId]),
    db.query(q.EXPORT_UPDATES, [userId]),
    db.query(q.EXPORT_POST_REPORTS, [userId])
  ])
  const pick = (direction, status) => follows.rows
    .filter(row => row.direction === direction && row.status === status)
    .map(row => ({ username: row.username, since: row.accepted_at ?? row.created_at }))
  return {
    following: pick('following', 'accepted'),
    followers: pick('follower', 'accepted'),
    requests: {
      sent: pick('following', 'pending').map(({ username, since }) => ({ username, requestedAt: since })),
      received: pick('follower', 'pending').map(({ username, since }) => ({ username, requestedAt: since }))
    },
    blocked: blocks.rows.map(row => ({ username: row.username, blockedAt: row.created_at })),
    likesGiven: likes.rows.map(row => ({ review: { author: row.author, book: row.book }, likedAt: row.created_at })),
    reportsMade: reports.rows.map(row => ({ review: { author: row.author, book: row.book }, reason: row.reason, note: row.note, reportedAt: row.created_at })),
    postLikesGiven: postLikes.rows.map(row => ({ post: row.type, author: row.author, likedAt: row.created_at })),
    comments: comments.rows.map(row => ({ post: row.type, author: row.author, text: row.body, hasSpoiler: row.has_spoiler, createdAt: row.created_at })),
    readingComments: updates.rows.map(row => ({ book: row.book, text: row.body, hasSpoiler: row.has_spoiler, page: row.page, percent: row.percent, createdAt: row.created_at })),
    commentReportsMade: postReports.rows.map(row => ({ author: row.author, reason: row.reason, note: row.note, reportedAt: row.created_at }))
  }
}

/**
 * Exportação completa (LGPD, art. 18, II e V). version 2 só acrescenta campos
 * à version 1: account.lastLoginAt/lastSeenAt, notifications, following,
 * followers, requests, blocked, likesGiven, reportsMade, postLikesGiven,
 * comments, readingComments e commentReportsMade.
 */
async function profilePageExport(userId) {
  const page = await profilePageService.get(userId)
  return { bio: page.bio, favorites: page.favorites.map(item => item.title) }
}

export async function exportJson(userId) {
  const [{ user, goals, books, lists }, social] = await Promise.all([loadExport(userId), loadSocial(userId)])
  return {
    app: 'Librishelf',
    version: 2,
    exportedAt: new Date().toISOString(),
    account: {
      username: user.name,
      email: user.email,
      emailVerified: user.email_verified,
      createdAt: user.created_at,
      lastLoginAt: user.last_login_at,
      lastSeenAt: user.last_seen_at,
      isPublic: user.is_public,
      showInCommunity: user.show_in_community,
      showActivity: user.show_activity,
      followApproval: user.follow_approval,
      allowIndexing: user.allow_indexing,
      followEmails: user.follow_emails,
      // A foto em si fica no app (Conta → Foto de perfil); aqui, se há e quem vê
      avatar: { hasPhoto: Boolean(user.has_avatar), visibility: user.avatar_visibility }
    },
    notifications: {
      followEmails: user.follow_emails,
      locale: user.email_locale,
      push: await pushPreferences(userId)
    },
    ...social,
    // Página pública (pacote 33): apresentação e favoritos (títulos, na ordem)
    profilePage: await profilePageExport(userId),
    readingGoals: goals,
    collection: await collectionService.exportData(userId),
    books: books.map(book => ({
      title: book.title,
      authors: book.authors,
      publisher: book.publisher,
      isbn: book.isbn,
      tags: book.tags,
      rating: book.rating,
      status: book.status,
      readDate: book.read_date,
      startedAt: book.started_at,
      publicationDate: book.publication_date,
      series: book.series,
      volume: book.series_index,
      notes: book.notes,
      pages: book.page_count,
      readings: book.readings,
      review: book.review,
      addedAt: book.added_at
    })),
    // Listas: livros na ordem da lista (título + ISBN para achar na estante)
    lists: lists.map(list => ({
      title: list.title,
      description: list.description,
      isPublic: list.is_public,
      ranked: list.ranked,
      createdAt: list.created_at,
      books: list.books
    }))
  }
}

export async function exportCsv(userId) {
  const { books } = await loadExport(userId)
  const rows = books.map(book => [
    book.title,
    book.authors.join(LIST_SEPARATOR),
    book.publisher,
    book.isbn,
    book.tags.join(LIST_SEPARATOR),
    book.rating,
    book.status,
    book.read_date,
    book.started_at,
    book.publication_date,
    book.series,
    book.series_index,
    book.notes,
    book.added_at,
    book.readings.map(r => r.finishedOn).filter(Boolean).join(LIST_SEPARATOR),
    book.page_count,
    book.review?.body ?? '',
    book.review?.hasSpoiler ? 'yes' : '',
    book.review?.visibility ?? ''
  ])
  return toCsv([CSV_COLUMNS, ...rows])
}

// Importar
const MAX_IMPORT_ROWS = 5000
// O Goodreads exporta 24 colunas e o Librishelf, 19
const MAX_IMPORT_COLUMNS = 100
const MAX_NOTES = 5000
const MAX_REVIEW = 5000
const GOODREADS_SHELVES = new Set(['read', 'currently-reading', 'to-read'])

/** ="0441013597" (como o Goodreads exporta) → 0441013597. */
function cleanIsbn(value) {
  const text = String(value ?? '').replace(/^="?|"$/g, '').replace(/[^0-9Xx]/g, '')
  return text || null
}

/** 2019/05/14, 2019-05-14 → '2019-05-14'; vazio, inválido ou dia que não existe → null. */
function cleanDate(value) {
  const match = String(value ?? '').trim().match(/^(\d{4})[/-](\d{1,2})[/-](\d{1,2})/)
  if (!match) return null
  const [y, m, d] = match.slice(1).map(Number)
  const check = new Date(Date.UTC(y, m - 1, d))
  if (check.getUTCFullYear() !== y || check.getUTCMonth() !== m - 1 || check.getUTCDate() !== d) return null
  return `${match[1]}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`
}

function cleanYear(value) {
  const year = String(value ?? '').trim()
  return /^\d{4}$/.test(year) ? `${year}-01-01` : null
}

/**
 * Publicação fora de PUB_MIN_YEAR–PUB_MAX_YEAR (clássicos com o ano da obra
 * original, ano digitado errado) fica sem data em vez de recusar a linha.
 */
function pubDateInRange(date) {
  if (!date) return null
  const year = Number(date.slice(0, 4))
  return year >= PUB_MIN_YEAR && year <= PUB_MAX_YEAR ? date : null
}

/** Data no futuro (relógio errado, ano digitado errado) vira hoje; antes de 1900 sai. */
function notFuture(date) {
  if (!date) return null
  if (Number(date.slice(0, 4)) < READ_MIN_YEAR) return null
  const today = new Date().toISOString().slice(0, 10)
  return date > today ? today : date
}

/** "Duna (Crônicas de Duna, #1)" → título "Duna", série "Crônicas de Duna", volume 1. */
export function splitSeries(rawTitle) {
  const title = String(rawTitle ?? '').trim()
  const match = title.match(/^(.+?)\s*\(([^()]+?),?\s*#(\d+(?:\.\d+)?)\)\s*$/)
  if (!match) return { title, series: null, seriesIndex: null }
  return { title: match[1].trim(), series: match[2].trim(), seriesIndex: match[3] }
}

function cleanPages(value) {
  const pages = Number(String(value ?? '').trim())
  return Number.isInteger(pages) && pages >= 1 && pages <= 20000 ? pages : null
}

function uniqueDates(dates) {
  return [...new Set(dates.map(notFuture).filter(Boolean))].sort()
}

function splitList(value, separator) {
  return String(value ?? '').split(separator).map(item => item.trim()).filter(Boolean)
}

export function fromGoodreads(record) {
  const { title, series, seriesIndex } = splitSeries(record.Title)
  const shelf = String(record['Exclusive Shelf'] ?? '').trim()
  const added = cleanDate(record['Date Added'])

  // Prateleiras do Goodreads viram categorias (menos as três de status).
  const tags = splitList(record.Bookshelves, ',')
    .filter(name => !GOODREADS_SHELVES.has(name))
    .map(name => name.replace(/-/g, ' '))

  const notes = [record['Private Notes'], record['My Review']]
    .map(text => String(text ?? '').replace(/<br\s*\/?>/gi, '\n').trim())
    .filter(Boolean)
    .join('\n\n')
    .slice(0, MAX_NOTES)

  let status = 'none'
  if (shelf === 'read') status = 'read'
  else if (shelf === 'currently-reading') status = 'reading'
  else if (shelf === 'to-read') status = 'want'

  const rating = Number(record['My Rating'])

  return {
    title,
    authors: [record.Author, ...splitList(record['Additional Authors'], ',')].map(name => String(name ?? '').trim()).filter(Boolean),
    publisher: String(record.Publisher ?? '').trim(),
    isbn: cleanIsbn(record.ISBN13) || cleanIsbn(record.ISBN),
    tags,
    rating: rating >= 1 && rating <= 5 ? rating : null,
    status,
    // Lido sem data no Goodreads: usa o dia em que foi adicionado.
    readDate: status === 'read' ? notFuture(cleanDate(record['Date Read']) || added) : null,
    startedAt: status === 'reading' ? notFuture(added) : null,
    pubDate: pubDateInRange(cleanYear(record['Year Published'])) || pubDateInRange(cleanYear(record['Original Publication Year'])),
    pages: cleanPages(record['Number of Pages']),
    series,
    seriesIndex,
    notes,
    // O Goodreads só exporta a data da última leitura; as outras ficam no relatório
    readCount: Number(record['Read Count']) || 0
  }
}

export function fromLibrishelf(record) {
  const status = ['read', 'reading', 'want'].includes(record.status) ? record.status : 'none'
  const rating = Number(record.rating)
  return {
    title: String(record.title ?? '').trim(),
    authors: splitList(record.authors, ';'),
    publisher: String(record.publisher ?? '').trim(),
    isbn: cleanIsbn(record.isbn),
    tags: splitList(record.tags, ';'),
    rating: rating >= 1 && rating <= 5 ? rating : null,
    status,
    readDate: status === 'read' || record.read_date ? notFuture(cleanDate(record.read_date)) : null,
    startedAt: status === 'reading' ? notFuture(cleanDate(record.started_at)) : null,
    pubDate: pubDateInRange(cleanDate(record.publication_date)),
    // Releituras (CSV novo); sem a coluna, a data de leitura de sempre
    readDates: status === 'read' || record.read_date || record.read_dates
      ? uniqueDates([...splitList(record.read_dates, ';').map(cleanDate), cleanDate(record.read_date)])
      : [],
    pages: cleanPages(record.pages),
    review: String(record.review ?? '').trim().slice(0, MAX_REVIEW) || null,
    reviewSpoiler: String(record.review_spoiler ?? '').trim().toLowerCase() === 'yes',
    reviewVisibility: record.review_visibility === 'followers' ? 'followers' : 'public',
    series: String(record.series ?? '').trim() || null,
    seriesIndex: String(record.volume ?? '').trim() || null,
    notes: String(record.notes ?? '').slice(0, MAX_NOTES)
  }
}

export function detectFormat(headers) {
  if (headers.includes('Exclusive Shelf') || headers.includes('Author l-f')) return 'goodreads'
  if (headers.includes('title') && headers.includes('authors')) return 'librishelf'
  return null
}

/**
 * Livros de um CSV enviado → objetos. Confere as colunas antes de montar as
 * linhas e não monta além do limite: um arquivo pequeno com milhares de colunas
 * vazias já travava o processo.
 */
export function readRecords(text, headers, options = {}) {
  if (headers.length > MAX_IMPORT_COLUMNS) {
    throw httpError(`O arquivo tem ${headers.length} colunas; o limite é ${MAX_IMPORT_COLUMNS}.`, STATUS.BAD_REQUEST, 'CSV_TOO_WIDE', { count: headers.length, max: MAX_IMPORT_COLUMNS })
  }
  const { records, total } = csvToObjects(text, { ...options, maxRows: MAX_IMPORT_ROWS })
  if (total === 0) throw httpError('O arquivo não tem nenhum livro.', STATUS.BAD_REQUEST, 'CSV_EMPTY')
  if (total > MAX_IMPORT_ROWS) {
    throw httpError(`O arquivo tem ${total} livros; o limite por importação é ${MAX_IMPORT_ROWS}.`, STATUS.BAD_REQUEST, 'CSV_TOO_MANY', { count: total, max: MAX_IMPORT_ROWS })
  }
  return records
}

export const keyOf = (title, author) => `${String(title).toLocaleLowerCase()}\u0000${String(author ?? '').toLocaleLowerCase()}`

/**
 * Grava um livro vindo de importação (Goodreads, Librishelf ou CSV genérico).
 * `seen` = { isbns, keys } do que já está na estante; é atualizado aqui.
 * → { result: 'imported', bookId, isbn13 } | { result: 'duplicate' }
 */
export async function insertImportedBook(userId, book, seen) {
  const { isbns, keys } = seen
  const input = normalizeBookInput({
    title: book.title,
    authors: book.authors,
    publisher: book.publisher,
    isbn: book.isbn,
    tags: book.tags.join(', '),
    rating: book.rating,
    pubDate: book.pubDate,
    readDate: book.status === 'read' ? book.readDate : null,
    series: book.series,
    seriesIndex: book.seriesIndex,
    notes: book.notes
  })

  const isbn13 = input.isbn ? normalizeIsbn13(input.isbn) : null
  const key = keyOf(input.title, input.authors[0])
  if ((isbn13 && isbns.has(isbn13)) || keys.has(key)) return { result: 'duplicate' }

  const bookId = await transaction(async (client) => {
    const id = await libraryRepository.createBook({ ...input, user_id: userId }, client)
    if (input.series || input.seriesIndex !== null || input.notes || book.pages) {
      await libraryRepository.updateExtras(id, { ...input, pageCount: book.pages ?? null }, client)
    }
    if (book.review) {
      await client.query(REVIEW_QUERIES.UPSERT, [id, userId, book.review, book.reviewSpoiler, book.reviewVisibility])
    }
    await readingService.importReadings(id, {
      status: book.status,
      finishedDates: book.readDates ?? (book.status === 'read' && input.readDate ? [input.readDate] : []),
      startedOn: book.status === 'reading' ? book.startedAt : null
    }, client)
    return id
  })

  if (isbn13) isbns.add(isbn13)
  keys.add(key)
  return { result: 'imported', bookId, isbn13 }
}

/**
 * Importa os livros do CSV. Pula o que já está na estante (mesmo ISBN, ou mesmo
 * título + primeiro autor) e devolve o resumo com o motivo de cada linha pulada.
 */
export async function importCsv(userId, buffer) {
  if (!buffer?.length) throw httpError('Envie o arquivo CSV.', STATUS.BAD_REQUEST, 'CSV_REQUIRED')

  const text = buffer.toString('utf8')
  const headers = readHeader(text)
  const format = detectFormat(headers)
  if (!format) {
    throw httpError('Formato não reconhecido: envie o CSV exportado do Goodreads ou do Librishelf.', STATUS.BAD_REQUEST, 'CSV_FORMAT')
  }
  const records = readRecords(text, headers)

  const { rows: existing } = await db.query(q.EXISTING_KEYS, [userId])
  const isbns = new Set(existing.map(row => row.isbn13).filter(Boolean))
  const keys = new Set(existing.map(row => keyOf(row.title, row.author)))

  const summary = { format, total: records.length, imported: 0, duplicates: 0, errors: [] }

  for (const [index, record] of records.entries()) {
    const line = index + 2 // linha 1 é o cabeçalho
    const book = format === 'goodreads' ? fromGoodreads(record) : fromLibrishelf(record)

    try {
      const { result } = await insertImportedBook(userId, book, { isbns, keys })
      if (result === 'duplicate') {
        summary.duplicates++
        continue
      }
      summary.imported++
    } catch (error) {
      if (summary.errors.length < 100) {
        summary.errors.push({ line, title: book.title || null, reason: error.status ? error.message : 'Erro ao gravar.' })
      }
      if (!error.status) logger.warn('Linha não importada', { userId, line, message: error.message })
    }
  }

  summary.failed = summary.total - summary.imported - summary.duplicates
  logger.info('Importação concluída', { userId, format, imported: summary.imported, duplicates: summary.duplicates, failed: summary.failed })
  if (summary.imported > 0) await vanguardaService.checkSafely(userId)
  return summary
}
