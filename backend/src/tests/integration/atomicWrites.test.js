import request from 'supertest'
import app from '../../app.js'
import { db } from '../../database/connection.js'
import { tokenFrom } from '../helpers/authToken.js'
import { confirmEmail } from '../helpers/confirmEmail.js'
import { insertImportedBook } from '../../services/dataService.js'
import { clearDatabase, closeDatabase } from '../../utils/db.js'

const PASSWORD = 'estante-7391'
const tokens = {}
const ids = {}
const auth = user => ({ Authorization: `Bearer ${tokens[user]}` })
const addBook = (user, fields) => request(app).post('/library').set(auth(user)).field({ authors: 'Autora', ...fields })
const titles = async user => (await db.query('SELECT title FROM librishelf.books WHERE user_id = $1 ORDER BY id', [ids[user]])).rows.map(row => row.title)

/** Faz uma etapa do meio falhar enquanto `work` roda. */
async function withBrokenStep(table, check, work) {
  await db.query(`ALTER TABLE librishelf.${table} ADD CONSTRAINT falha_de_teste CHECK (${check}) NOT VALID`)
  try {
    return await work()
  } finally {
    await db.query(`ALTER TABLE librishelf.${table} DROP CONSTRAINT falha_de_teste`)
  }
}
const BAD_DATE = '2001-01-01'
const brokenReading = work => withBrokenStep('readings', `finished_on IS DISTINCT FROM '${BAD_DATE}'`, work)

beforeAll(async () => {
  await clearDatabase()
  for (const name of ['ana', 'bia']) {
    await request(app).post('/auth/register').send({ acceptTerms: true, username: name, password: PASSWORD, email: `${name}@exemplo.test` })
    await confirmEmail(name)
    tokens[name] = tokenFrom(await request(app).post('/auth/login').send({ username: name, password: PASSWORD }))
    ids[name] = (await db.query('SELECT id FROM librishelf.users WHERE name = $1', [name])).rows[0].id
  }
})

afterAll(async () => {
  await closeDatabase()
})

describe('limites de lista com pedidos ao mesmo tempo', () => {
  const create = body => request(app).post('/lists').set(auth('ana')).send(body)

  it('60 listas de uma vez: só 50 entram', async () => {
    const results = await Promise.all(Array.from({ length: 60 }, (_, i) => create({ title: `Lista ${i}` })))
    expect(results.filter(res => res.status === 400).every(res => res.body.code === 'LIST_LIMIT')).toBe(true)
    const { rows: [{ total }] } = await db.query('SELECT count(*)::int AS total FROM librishelf.lists WHERE user_id = $1', [ids.ana])
    expect(total).toBe(50)
  })

  it('livros numa lista quase cheia: não passa de 200', async () => {
    const { rows: [{ id }] } = await db.query('SELECT id FROM librishelf.lists WHERE user_id = $1 ORDER BY id LIMIT 1', [ids.ana])
    await db.query("INSERT INTO librishelf.books (title, user_id) SELECT 'Livro ' || n, $1 FROM generate_series(1, 210) n", [ids.ana])
    const { rows: books } = await db.query('SELECT id FROM librishelf.books WHERE user_id = $1 ORDER BY id', [ids.ana])
    await db.query('INSERT INTO librishelf.list_items (list_id, book_id, position) SELECT $1, id, ord FROM unnest($2::int[]) WITH ORDINALITY AS b(id, ord)', [id, books.slice(0, 198).map(book => book.id)])
    await Promise.all(books.slice(198).map(book => request(app).post(`/lists/${id}/items`).set(auth('ana')).send({ bookId: book.id })))
    const { rows: [{ total }] } = await db.query('SELECT count(*)::int AS total FROM librishelf.list_items WHERE list_id = $1', [id])
    expect(total).toBe(200)
  })

  it('lista criada a partir de um livro que não existe: nada fica gravado', async () => {
    const res = await request(app).post('/lists').set(auth('bia')).send({ title: 'Com livro', bookId: 999999 })
    expect(res.status).toBe(404)
    expect((await db.query('SELECT 1 FROM librishelf.lists WHERE user_id = $1', [ids.bia])).rows).toEqual([])
  })
})

describe('falha no meio não deixa livro pela metade', () => {
  it('cadastro', async () => {
    const res = await brokenReading(() => addBook('bia', { title: 'Pela metade', readDate: BAD_DATE }))
    expect(res.status).toBe(500)
    expect(await titles('bia')).toEqual([])
  })

  it('edição', async () => {
    const { bookId } = (await addBook('bia', { title: 'Original' })).body
    const res = await brokenReading(() => request(app).put(`/library/${bookId}`).set(auth('bia')).send({ title: 'Trocado', authors: ['Autora'], readDate: BAD_DATE }))
    expect(res.status).toBe(500)
    expect(await titles('bia')).toEqual(['Original'])
  })

  it('importação', async () => {
    const book = { title: 'Importado', authors: ['Autora'], tags: [], status: 'read', readDates: [BAD_DATE] }
    const seen = { isbns: new Set(), keys: new Set() }
    await expect(brokenReading(() => insertImportedBook(ids.bia, book, seen))).rejects.toThrow()
    expect(await titles('bia')).toEqual(['Original'])
    expect(seen.keys.size).toBe(0)
  })

  it('"Quero ler" da comunidade', async () => {
    const { bookId } = (await addBook('ana', { title: 'Da comunidade' })).body
    await request(app).patch('/auth/me/visibility').set(auth('ana')).send({ isPublic: true, showInCommunity: true, showActivity: true })
    const want = () => request(app).post(`/community/books/${bookId}/want`).set(auth('bia'))
    const res = await withBrokenStep('books', "reading_status IS DISTINCT FROM 'want'", want)
    expect(res.status).toBe(500)
    expect(await titles('bia')).toEqual(['Original'])
    expect((await want()).status).toBeLessThan(300)
    expect(await titles('bia')).toEqual(['Original', 'Da comunidade'])
  })
})
