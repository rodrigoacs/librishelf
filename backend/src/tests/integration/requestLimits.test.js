import request from 'supertest'
import app from '../../app.js'
import { tokenFrom } from '../helpers/authToken.js'
import { clearDatabase, closeDatabase } from '../../utils/db.js'

const PASSWORD = 'estante-7391'
const NODE_ENV = process.env.NODE_ENV
const tokens = {}

beforeAll(async () => {
  await clearDatabase()
  for (const name of ['ana', 'bia']) {
    await request(app).post('/auth/register').send({ acceptTerms: true, username: name, password: PASSWORD, email: `${name}@exemplo.test` })
    tokens[name] = tokenFrom(await request(app).post('/auth/login').send({ username: name, password: PASSWORD }))
  }
  // Os limitadores ficam desligados com NODE_ENV=test
  process.env.NODE_ENV = 'development'
})

afterAll(async () => {
  process.env.NODE_ENV = NODE_ENV
  await closeDatabase()
})

/** Faz `total` pedidos em blocos → { status: quantos } */
async function flood(total, send) {
  const counts = {}
  for (let done = 0; done < total; done += 25) {
    for (const res of await Promise.all(Array.from({ length: Math.min(25, total - done) }, send))) counts[res.status] = (counts[res.status] || 0) + 1
  }
  return counts
}

const tags = name => request(app).get('/tags').set('Authorization', `Bearer ${tokens[name]}`)

describe('limites de requisições', () => {
  it('rotas com login: 300 por minuto por pessoa, sem afetar quem usa o mesmo IP', async () => {
    expect(await flood(310, () => tags('ana'))).toEqual({ 200: 300, 429: 10 })
    expect((await tags('ana')).body.code).toBe('RATE_LIMIT')
    expect((await tags('bia')).status).toBe(200)
  }, 30_000)

  it('webhook do Mercado Pago tem limite', async () => {
    const counts = await flood(310, () => request(app).post('/webhooks/mercadopago?topic=payment&id=1').send({}))
    expect(counts).toEqual({ 200: 300, 429: 10 })
  }, 30_000)

  it.each(['/avatars/ana/report', '/profile-page/u/ana/bio/report'])('%s: sem login não gasta o limite de quem denuncia', async path => {
    expect(await flood(60, () => request(app).post(path).send({ reason: 'spam' }))).toEqual({ 401: 60 })
    const res = await request(app).post(path).set('Authorization', `Bearer ${tokens.bia}`).send({ reason: 'spam' })
    expect(res.status).not.toBe(429)
  })
})
