/**
 * Troca os livros da conta dos prints por livros e capas reais (realBooks.js).
 * Roda depois do seed.js e antes do e2e/landing/demo.sql, e pode repetir:
 *
 *   DB_NAME=librishelf_landing UPLOAD_DIR=… node --env-file=./src/.env.local src/scripts/seedRealBooks.js
 *
 * Apaga os livros dessa conta: por isso recusa qualquer banco que não seja o
 * de demonstração, no computador local. Os outros leitores seguem fictícios.
 */
import { db } from '../database/connection.js'
import { syncCoverVersions } from '../database/coverSync.js'
import { saveBookCover, deleteBookCover } from '../utils/imageProcessor.js'
import logger from '../utils/logger.js'
import { REAL_BOOKS, REAL_LISTS } from './realBooks.js'

const DEMO_DB = 'librishelf_landing'
const LOCAL_HOSTS = ['localhost', '127.0.0.1', '::1']
const YEAR_GOAL = 24
const DAY = 24 * 60 * 60 * 1000
const daysAgo = days => new Date(Date.now() - days * DAY)
const isoDay = date => date.toISOString().slice(0, 10)

function checkSafety() {
  const { NODE_ENV, DB_NAME, DB_HOST } = process.env
  if (NODE_ENV === 'production' || DB_NAME !== DEMO_DB || !LOCAL_HOSTS.includes(DB_HOST)) {
    throw new Error(`só roda no banco local ${DEMO_DB} (DB_NAME=${DB_NAME}, DB_HOST=${DB_HOST}).`)
  }
}

// Um pedido por vez. O limite da Open Library não vale para capa pedida pelo
// id: https://openlibrary.org/dev/docs/api/covers
async function downloadCovers() {
  const covers = new Map()
  for (const { cover, title } of REAL_BOOKS) {
    const res = await fetch(`https://covers.openlibrary.org/b/id/${cover}-L.jpg?default=false`, { signal: AbortSignal.timeout(30000) })
    if (!res.ok) throw new Error(`capa de "${title}": ${res.status}`)
    covers.set(cover, Buffer.from(await res.arrayBuffer()))
  }
  return covers
}

async function insertBook(client, userId, book, addedAt) {
  const { rows: [{ id }] } = await client.query(
    'SELECT librishelf.add_book($1, $2, $3, $4, $5, $6, NULL, $7, $8) AS id',
    [book.title, `${book.year}-01-01`, [book.author], book.publisher, [book.tag],
      book.read ? isoDay(daysAgo(book.read)) : null, userId, book.rating ?? null])

  const status = book.page ? 'reading' : book.want ? 'want' : null
  const startedOn = book.page ? isoDay(daysAgo(12)) : null
  await client.query(`
    UPDATE librishelf.books
    SET page_count = $2, reading_status = $3, started_at = $4, created_at = $5::timestamptz, last_modified = $5::timestamptz
    WHERE id = $1
  `, [id, book.pages, status, startedOn, addedAt])

  if (book.read) {
    await client.query('INSERT INTO librishelf.readings (book_id, started_on, finished_on) VALUES ($1, $2, $3)',
      [id, isoDay(daysAgo(book.read + Math.ceil(book.pages / 30))), isoDay(daysAgo(book.read))])
  } else if (book.page) {
    await client.query(`
      INSERT INTO librishelf.readings (book_id, started_on, current_page, progress_percent, progress_updated_at)
      VALUES ($1, $2, $3, $4, now())
    `, [id, startedOn, book.page, Math.round(book.page / book.pages * 100)])
  }
  return id
}

async function insertList(client, userId, list, ids) {
  const { rows: [{ id }] } = await client.query(
    'INSERT INTO librishelf.lists (user_id, title, is_public, ranked) VALUES ($1, $2, $3, false) RETURNING id',
    [userId, list.title, list.isPublic])
  await client.query(`
    INSERT INTO librishelf.list_items (list_id, book_id, position)
    SELECT $1, book_id, ord FROM unnest($2::int[]) WITH ORDINALITY AS o(book_id, ord)
  `, [id, list.books.map(title => ids.get(title))])
}

async function main() {
  checkSafety()
  // "demo" no seed; "maria" depois do demo.sql
  const { rows: [user] } = await db.query("SELECT id FROM librishelf.users WHERE name IN ('demo', 'maria')")
  if (!user) throw new Error('rode o seed.js antes.')

  // Tudo baixado antes de apagar: sem internet, nada muda
  const covers = await downloadCovers()
  const ids = new Map()
  let removed

  const client = await db.connect()
  try {
    await client.query('BEGIN')
    await client.query('DELETE FROM librishelf.lists WHERE user_id = $1', [user.id])
    ;({ rows: removed } = await client.query('DELETE FROM librishelf.books WHERE user_id = $1 RETURNING id', [user.id]))
    for (const table of ['authors', 'publishers', 'tags']) {
      await client.query(`DELETE FROM librishelf.${table} WHERE user_id = $1`, [user.id])
    }
    for (const [index, book] of REAL_BOOKS.entries()) {
      ids.set(book.title, await insertBook(client, user.id, book, daysAgo(REAL_BOOKS.length - index)))
    }
    for (const list of REAL_LISTS) await insertList(client, user.id, list, ids)
    await client.query('UPDATE librishelf.reading_goals SET target = $2 WHERE user_id = $1', [user.id, YEAR_GOAL])
    await client.query('COMMIT')
  } catch (err) {
    await client.query('ROLLBACK')
    throw err
  } finally {
    client.release()
  }

  await Promise.all(removed.map(({ id }) => deleteBookCover(id)))
  for (const { cover, title } of REAL_BOOKS) await saveBookCover(covers.get(cover), ids.get(title))
  await syncCoverVersions(db)
  logger.info('Livros reais na conta dos prints', { livros: ids.size, listas: REAL_LISTS.length })
}

main()
  .catch(err => {
    logger.error('Seed de livros reais recusado ou incompleto', { message: err.message })
    process.exitCode = 1
  })
  .finally(() => db.end())
