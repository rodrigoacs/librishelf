import request from 'supertest'
import app from '../../app.js'
import { db } from '../../database/connection.js'
import { confirmEmail } from '../helpers/confirmEmail.js'
import { tokenFrom } from '../helpers/authToken.js'
import { clearDatabase, closeDatabase } from '../../utils/db.js'

// Origem do cadastro por UTM (pacote 63): gravada na conta, somada no Admin.
const PASSWORD = 'estante-7391'
const BOOST = { source: 'instagram', medium: 'paid', campaign: 'boost-dez26' }
let admin = {}

const register = (name, extra = {}) => request(app).post('/auth/register')
  .send({ acceptTerms: true, username: name, password: PASSWORD, email: `${name}@example.com`, ...extra })

const utmOf = async name => (await db.query(
  `SELECT signup_utm_source AS source, signup_utm_medium AS medium, signup_utm_campaign AS campaign,
          signup_utm_content AS content, signup_utm_term AS term
   FROM librishelf.users WHERE name = $1`, [name])).rows[0]

const idOf = async name => (await db.query('SELECT id FROM librishelf.users WHERE name = $1', [name])).rows[0].id

const NO_UTM = { source: null, medium: null, campaign: null, content: null, term: null }

beforeAll(async () => {
  await clearDatabase()
  await register('chefe')
  await confirmEmail('chefe')
  await db.query("UPDATE librishelf.users SET role = 'admin' WHERE name = 'chefe'")
  const token = tokenFrom(await request(app).post('/auth/login').send({ username: 'chefe', password: PASSWORD }))
  const res = await request(app).post('/admin/unlock').set({ Authorization: `Bearer ${token}` }).send({ password: PASSWORD })
  const unlock = (res.headers['set-cookie'] || []).find(c => c.startsWith('admin_unlock='))?.split(';')[0] || ''
  admin = { Authorization: `Bearer ${token}`, Cookie: unlock }
}, 30_000)

afterAll(closeDatabase)

describe('cadastro', () => {
  test('UTM válida é gravada na conta, em minúsculas', async () => {
    const res = await register('ana', { utm: { source: 'Instagram', medium: 'paid', campaign: 'boost-dez26', content: 'reels_1', term: 'livros' } })
    expect(res.status).toBe(201)
    expect(await utmOf('ana')).toEqual({ ...BOOST, content: 'reels_1', term: 'livros' })
  }, 15_000)

  test('UTM inválida: a conta nasce e só o campo inválido fica null', async () => {
    const res = await register('bia', { utm: { source: 'instagram', medium: 'pago pelo app', campaign: 'x'.repeat(101), term: 42 } })
    expect(res.status).toBe(201)
    expect(await utmOf('bia')).toEqual({ ...NO_UTM, source: 'instagram' })
  }, 15_000)

  test('UTM ausente ou malformada: cadastro normal, colunas null', async () => {
    expect((await register('caio')).status).toBe(201)
    expect((await register('duda', { utm: 'instagram' })).status).toBe(201)
    expect((await register('eva', { utm: ['instagram'] })).status).toBe(201)
    for (const name of ['caio', 'duda', 'eva']) expect(await utmOf(name)).toEqual(NO_UTM)
  }, 30_000)
})

describe('admin', () => {
  beforeAll(async () => {
    // Mais três da campanha: confirmado, com 10 livros e com Pro pago
    for (const name of ['fabi', 'gil', 'hugo']) await register(name, { utm: BOOST })
    await confirmEmail('ana')
    await confirmEmail('fabi')
    const gil = await idOf('gil')
    for (let i = 0; i < 10; i++) await db.query('INSERT INTO librishelf.books (title, user_id) VALUES ($1, $2)', [`Livro ${i}`, gil])
    // Vanguarda conta como "chegou a 10 livros" mesmo sem os livros hoje
    await db.query("INSERT INTO librishelf.entitlements (user_id, kind, source) VALUES ($1, 'vanguarda', 'grant')", [await idOf('fabi')])
    const hugo = await idOf('hugo')
    await db.query(
      `INSERT INTO librishelf.payments (user_id, offer_code, provider, external_id, method, amount_cents, status, paid_at)
       VALUES ($1, 'annual', 'mercadopago', 'mp-campanha-1', 'pix', 9900, 'approved', now())`, [hugo])
    // Pagamento reembolsado não conta
    await db.query(
      `INSERT INTO librishelf.payments (user_id, offer_code, provider, external_id, method, amount_cents, status, paid_at, refunded_at)
       VALUES ($1, 'annual', 'mercadopago', 'mp-campanha-2', 'pix', 9900, 'approved', now(), now())`, [await idOf('bia')])
    // Conta antiga, fora da janela de 7 dias
    await register('velha', { utm: BOOST })
    await db.query("UPDATE librishelf.users SET created_at = now() - interval '40 days' WHERE name = 'velha'")
  }, 60_000)

  test('agrupa por source + medium + campaign, sem campanha por último', async () => {
    const res = await request(app).get('/admin/campaigns?days=7').set(admin)
    expect(res.status).toBe(200)
    expect(res.body.days).toBe(7)
    expect(res.body.minBooks).toBe(10)
    expect(res.body.rows).toEqual([
      { ...BOOST, signups: 4, verified: 2, reached_books: 2, paid: 1 },
      { source: 'instagram', medium: null, campaign: null, signups: 1, verified: 0, reached_books: 0, paid: 0 },
      // chefe, caio, duda, eva
      { source: null, medium: null, campaign: null, signups: 4, verified: 1, reached_books: 0, paid: 0 }
    ])
    expect(res.body.totals).toEqual({ signups: 9, verified: 3, reached_books: 2, paid: 1 })
  })

  test('janela maior pega a conta antiga', async () => {
    const res = await request(app).get('/admin/campaigns?days=90').set(admin)
    expect(res.body.rows[0]).toMatchObject({ ...BOOST, signups: 5 })
  })

  test('período inválido é 400; quem não é admin não vê', async () => {
    expect((await request(app).get('/admin/campaigns?days=0').set(admin)).status).toBe(400)
    const token = tokenFrom(await request(app).post('/auth/login').send({ username: 'caio', password: PASSWORD }))
    expect((await request(app).get('/admin/campaigns').set({ Authorization: `Bearer ${token}` })).status).toBe(403)
  })
})

// Atalho ?ref= da landing: vira source + medium; fora da lista, 'outro'
describe('ref e cadastros por dia', () => {
  test('ref da lista e ref desconhecido', async () => {
    expect((await register('iris', { utm: { ref: 'ig-bio' } })).status).toBe(201)
    expect((await register('juca', { utm: { ref: 'cupom-secreto' } })).status).toBe(201)
    expect(await utmOf('iris')).toEqual({ ...NO_UTM, source: 'instagram', medium: 'bio' })
    expect(await utmOf('juca')).toEqual({ ...NO_UTM, source: 'outro' })
  }, 15_000)

  test('por dia e origem, com confirmados e 10 livros', async () => {
    await confirmEmail('iris')
    const res = await request(app).get('/admin/campaigns?days=7').set(admin)
    const today = res.body.daily[0].day
    expect(today).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    const ofToday = res.body.daily.filter(row => row.day === today)
    expect(ofToday).toContainEqual({ day: today, source: 'instagram', medium: 'bio', signups: 1, verified: 1, reached_books: 0 })
    expect(ofToday).toContainEqual({ day: today, source: 'outro', medium: null, signups: 1, verified: 0, reached_books: 0 })
    expect(ofToday).toContainEqual({ day: today, source: 'instagram', medium: 'paid', signups: 4, verified: 2, reached_books: 2 })
    // A conta de 40 dias atrás fica fora da janela de 7
    expect(res.body.daily.every(row => row.day >= res.body.daily.at(-1).day)).toBe(true)
    expect(res.body.daily.reduce((sum, row) => sum + row.signups, 0)).toBe(res.body.totals.signups)
  })
})
