import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import request from 'supertest'
import sharp from 'sharp'
import { confirmEmail } from '../helpers/confirmEmail.js'
import { tokenFrom } from '../helpers/authToken.js'
import { clearDatabase, closeDatabase } from '../../utils/db.js'

// Pasta de capas só deste teste: as capas de outros testes (ou do seu banco
// local, se o .env.test não define UPLOAD_DIR) não entram no mosaico, e as
// suas não são tocadas. O app é importado depois de trocar a variável.
const uploadDir = fs.mkdtempSync(path.join(os.tmpdir(), 'librishelf-preview-'))
process.env.UPLOAD_DIR = uploadDir
const { default: app } = await import('../../app.js')

const tokens = {}
const auth = user => ({ Authorization: `Bearer ${tokens[user]}` })
const head = name => request(app).get(`/meta/u/${name}`).then(res => res.text)
const tag = (html, property) => html.match(new RegExp(`<meta (?:property|name)="${property}" content="([^"]*)">`))?.[1]

async function signUp(name) {
  await request(app).post('/auth/register').send({ acceptTerms: true, username: name, password: 'estante-7391', email: `${name}@example.com` })
  await confirmEmail(name)
  tokens[name] = tokenFrom(await request(app).post('/auth/login').send({ username: name, password: 'estante-7391' }))
}

async function addBook(user, title, readDate) {
  const res = await request(app).post('/library').set(auth(user)).field({ title, authors: 'Autor', ...(readDate ? { readDate } : {}) })
  return res.body.bookId
}

async function uploadCover(user, bookId, color) {
  const image = await sharp({ create: { width: 300, height: 450, channels: 3, background: color } }).jpeg().toBuffer()
  const res = await request(app).post(`/library/${bookId}/cover`).set(auth(user)).attach('coverImage', image, { filename: 'capa.jpg', contentType: 'image/jpeg' })
  expect(res.statusCode).toBe(200)
}

beforeAll(async () => {
  await clearDatabase()
  await signUp('lu')
  await signUp('oculta')
})

afterAll(async () => {
  await closeDatabase()
  fs.rmSync(uploadDir, { recursive: true, force: true })
})

describe('Prévia das bibliotecas públicas (Open Graph)', () => {
  it('privada ou inexistente: tags genéricas e noindex', async () => {
    for (const name of ['oculta', 'ninguem']) {
      const html = await head(name)
      expect(tag(html, 'robots')).toBe('noindex, nofollow')
      expect(tag(html, 'og:title')).toBe('Librishelf')
      expect(tag(html, 'og:type')).toBe('website')
      expect(html).not.toContain('profile:username')
    }
    expect((await request(app).get('/meta/u/oculta/image.jpg')).statusCode).toBe(404)
  })

  it('pública sem capas: título e números, imagem padrão', async () => {
    await request(app).patch('/auth/me/visibility').set(auth('lu')).send({ isPublic: true })
    let html = await head('lu')
    expect(tag(html, 'og:title')).toBe('Biblioteca de lu · Librishelf')
    expect(tag(html, 'og:description')).toBe('Veja a biblioteca de lu no Librishelf.')
    expect(tag(html, 'og:url')).toMatch(/\/u\/lu$/)

    await addBook('lu', 'Um', '2024-01-01')
    await addBook('lu', 'Dois')
    html = await head('lu')
    expect(tag(html, 'og:description')).toBe('2 livros na estante · 1 lido. Veja a biblioteca de lu no Librishelf.')
    expect(tag(html, 'og:image')).toMatch(/\/og-image\.png$/)
    expect(tag(html, 'og:image:width')).toBe('1200')
    expect(tag(html, 'twitter:card')).toBe('summary_large_image')
    expect((await request(app).get('/meta/u/lu/image.jpg')).statusCode).toBe(404)
  })

  it('com capas: mosaico 1200×630 leve, versão muda com capa nova', async () => {
    const ids = []
    for (const color of ['#7a2e2e', '#1e3a5f', '#2f5d3a']) {
      const id = await addBook('lu', `Livro ${color}`)
      await uploadCover('lu', id, color)
      ids.push(id)
    }
    const html = await head('lu')
    const image = tag(html, 'og:image')
    expect(image).toMatch(/\/api\/meta\/u\/lu\/image\.jpg\?v=[0-9a-z]+$/)
    expect(tag(html, 'og:image:width')).toBe('1200')
    expect(tag(html, 'og:image:height')).toBe('630')
    expect(tag(html, 'twitter:card')).toBe('summary_large_image')

    const res = await request(app).get('/meta/u/lu/image.jpg')
    expect(res.statusCode).toBe(200)
    expect(res.headers['content-type']).toMatch(/image\/jpeg/)
    expect(res.headers['cache-control']).toMatch(/max-age/)
    expect(res.body.length).toBeLessThan(300 * 1024)
    const meta = await sharp(res.body).metadata()
    expect([meta.width, meta.height]).toEqual([1200, 630])

    // Capa nova (last_modified muda) → URL nova
    await new Promise(resolve => setTimeout(resolve, 1100))
    await uploadCover('lu', ids[0], '#5b2b6e')
    expect(tag(await head('lu'), 'og:image')).not.toBe(image)
  })

  it('robots acompanha a opção "aparecer em buscadores"', async () => {
    await request(app).patch('/auth/me/visibility').set(auth('lu')).send({ allowIndexing: true })
    expect(tag(await head('lu'), 'robots')).toBe('index, follow')
  })
})

describe('Página de uma resenha', () => {
  const page = (id, name = 'lu') => request(app).get(`/library/public/u/${name}/reviews/${id}`)
  const write = async (bookId, data) => (await request(app).put(`/library/${bookId}/review`).set(auth('lu')).send(data)).body.review.id

  it('abre sem login, com nota e trecho na prévia e a imagem do livro', async () => {
    const bookId = await addBook('lu', 'Duna', '2024-02-01')
    await request(app).patch(`/library/${bookId}/rating`).set(auth('lu')).send({ rating: 4.5 })
    const id = await write(bookId, { body: `Areia e "profecia". ${'Muita política. '.repeat(30)}` })

    const res = await page(id)
    expect(res.statusCode).toBe(200)
    expect(res.body).toMatchObject({ review: { id, bookId, author: { username: 'lu' }, book: { title: 'Duna' }, likedByMe: false }, indexable: true })
    await request(app).patch('/auth/me/visibility').set(auth('lu')).send({ allowIndexing: false })
    expect((await page(id)).body.indexable).toBe(false)
    expect(tag(await head(`lu/reviews/${id}`), 'robots')).toBe('noindex, nofollow')
    expect((await page(id, 'oculta')).statusCode).toBe(404)

    let html = await head(`lu/reviews/${id}`)
    expect(tag(html, 'og:title')).toBe('Duna · resenha de lu')
    expect(tag(html, 'og:description')).toContain('Areia e &quot;profecia&quot;. Muita política.')
    expect(tag(html, 'og:description')).toMatch(/[^.]…$/)
    expect(tag(html, 'og:url')).toMatch(new RegExp(`/u/lu/reviews/${id}$`))
    expect(tag(html, 'og:image')).toMatch(/og-image\.png$/)
    expect((await request(app).get(`/meta/u/lu/reviews/${id}/image.jpg`)).statusCode).toBe(404)

    await uploadCover('lu', bookId, '#7a2e2e')
    html = await head(`lu/reviews/${id}`)
    expect(tag(html, 'og:image')).toContain(`/api/meta/u/lu/reviews/${id}/image.jpg?v=`)
    const image = await request(app).get(`/meta/u/lu/reviews/${id}/image.jpg`)
    expect(image.headers['content-type']).toBe('image/jpeg')
    expect(await sharp(image.body).metadata()).toMatchObject({ width: 1200, height: 630 })
  })

  it('spoiler fica fora da prévia; resenha de seguidores não tem página', async () => {
    const bookId = await addBook('lu', 'Messias de Duna')
    const id = await write(bookId, { body: 'O Paul morre no fim.', hasSpoiler: true })
    const html = await head(`lu/reviews/${id}`)
    expect(html).not.toContain('Paul')
    expect(tag(html, 'og:description')).toContain('A resenha tem spoiler.')

    await write(bookId, { body: 'Só para vocês.', visibility: 'followers' })
    expect((await page(id)).statusCode).toBe(404)
    expect(tag(await head(`lu/reviews/${id}`), 'og:title')).toBe('Librishelf')
  })
})
