import request from 'supertest'
import app from '../../app.js'
import { db } from '../../database/connection.js'
import { clearDatabase, closeDatabase } from '../../utils/db.js'
import { confirmEmail } from '../helpers/confirmEmail.js'
import { tokenFrom } from '../helpers/authToken.js'

const ISBN = '9788576573135'
const WORK = 'OL893415W'
const tokens = {}
const books = {}
const call = (who, method, path) => {
  const req = request(app)[method](path)
  return who ? req.set('Authorization', `Bearer ${tokens[who]}`) : req
}
const page = (who, key = ISBN) => call(who, 'get', `/library/public/books/${key}`)
const visibility = (who, data) => call(who, 'patch', '/auth/me/visibility').send(data)

beforeAll(async () => {
  await clearDatabase()
  for (const name of ['ana', 'bia', 'caio', 'privado', 'leitor']) {
    await request(app).post('/auth/register').send({ acceptTerms: true, username: name, password: 'estante-7391', email: `${name}@example.com` })
    await confirmEmail(name)
    tokens[name] = tokenFrom(await request(app).post('/auth/login').send({ username: name, password: 'estante-7391' }))
    if (name === 'leitor') continue
    const res = await call(name, 'post', '/library').field({ title: name === 'caio' ? 'DUNA (capa dura)' : 'Duna', authors: 'Frank Herbert', isbn: ISBN })
    books[name] = res.body.bookId
    if (name !== 'privado') await visibility(name, { isPublic: true, showInCommunity: true, allowIndexing: name === 'ana' })
  }
  await call('ana', 'put', `/library/${books.ana}/review`).send({ body: 'Resenha da ana.' })
  await call('bia', 'put', `/library/${books.bia}/review`).send({ body: 'Resenha da bia.' })
  await call('privado', 'put', `/library/${books.privado}/review`).send({ body: 'Resenha privada.' })
  await call('ana', 'patch', `/library/${books.ana}/rating`).send({ rating: 5 })
  await call('bia', 'patch', `/library/${books.bia}/rating`).send({ rating: 4 })
}, 60_000)

afterAll(closeDatabase)

describe('Página pública do livro', () => {
  it('sem login: conta a comunidade e mostra só as resenhas de quem permite buscadores', async () => {
    const { statusCode, body } = await page()
    expect(statusCode).toBe(200)
    expect(body).toMatchObject({ key: ISBN, title: 'Duna', authors: 'Frank Herbert', readerCount: 3, reviewCount: 2, indexable: true, viewer: null })
    expect(body.reviews.map(review => review.body)).toEqual(['Resenha da ana.'])
  })

  it('a média só aparece a partir de três notas', async () => {
    expect((await page()).body.averageRating).toBeNull()
    await call('caio', 'patch', `/library/${books.caio}/rating`).send({ rating: 4 })
    expect((await page()).body).toMatchObject({ averageRating: 4.3, ratingCount: 3 })
  })

  it('com login: todas as resenhas da comunidade, e "Quero ler" põe na estante', async () => {
    let { body } = await page('leitor')
    expect(body.reviews.map(review => review.author.username).sort()).toEqual(['ana', 'bia'])
    expect(body.viewer.bookId).toBeNull()
    const added = await call('leitor', 'post', `/community/books/${body.viewer.sourceId}/want`)
    expect(added.statusCode).toBe(201)
    body = (await page('leitor')).body
    expect(body.viewer.bookId).toBe(added.body.bookId)
    expect(body.readerCount).toBe(3) // estante privada não conta
  })

  it('bloqueio tira a pessoa da página de quem bloqueou', async () => {
    await call('leitor', 'post', '/social/blocks/bia')
    const { body } = await page('leitor')
    expect([body.readerCount, body.reviews.map(review => review.author.username)]).toEqual([2, ['ana']])
    await call('leitor', 'delete', '/social/blocks/bia')
  })

  it('ISBN e obra do Open Library levam à mesma página, com a obra como endereço', async () => {
    await db.query('UPDATE librishelf.books SET ol_work_key = $1 WHERE id = $2', [`/works/${WORK}`, books.ana])
    expect((await page(null, ISBN)).body.key).toBe(WORK)
    expect((await page(null, WORK)).body).toMatchObject({ key: WORK, readerCount: 3 })
    expect((await call('ana', 'get', `/community/books/${books.ana}`)).body.pageKey).toBe(WORK)
    expect((await request(app).get(`/library/public/u/ana/reviews/${(await page()).body.reviews[0].id}`)).body.review.book.pageKey).toBe(WORK)
  })

  it('prévia com canonical; sem resenha que possa ser indexada, noindex', async () => {
    let html = (await request(app).get(`/meta/books/${ISBN}`)).text
    expect(html).toContain('content="index, follow"')
    expect(html).toMatch(new RegExp(`<link rel="canonical" href="[^"]+/book/${WORK}">`))
    expect(html).toContain('Duna, de Frank Herbert')
    expect(html).toContain('Nota 4,3 de 5 · 3 leitores · 2 resenhas.')
    await visibility('ana', { allowIndexing: false })
    html = (await request(app).get(`/meta/books/${ISBN}`)).text
    expect(html).toContain('noindex')
    expect((await page()).body.reviews).toEqual([])
  })

  it('livro que ninguém da comunidade tem, ou chave inválida: 404', async () => {
    for (const key of ['9780000000002', 'OL1W', 'abc']) expect((await page(null, key)).statusCode).toBe(404)
    expect((await request(app).get('/meta/books/abc')).text).toContain('noindex')
  })
})
