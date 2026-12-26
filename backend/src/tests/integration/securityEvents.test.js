import request from 'supertest'
import app from '../../app.js'
import { db } from '../../database/connection.js'
import { tokenFrom } from '../helpers/authToken.js'
import { captureLogs } from '../helpers/captureLogs.js'
import { waitFor } from '../helpers/waitFor.js'
import { clearDatabase, closeDatabase } from '../../utils/db.js'
import { testOutbox } from '../../services/mailService.js'
import { ALERTS, resetSecurityEvents } from '../../services/securityEvents.js'

const PASSWORD = 'estante-7391'
const login = (username, password = PASSWORD) => request(app).post('/auth/login').send({ username, password })
const mailTo = (to, subject) => testOutbox().find(mail => mail.to === to && mail.subject === subject)
const alerts = async () => (await db.query("SELECT message, location, detail FROM librishelf.error_reports WHERE message LIKE 'Alerta de segurança%'")).rows
let ana

beforeAll(async () => {
  await clearDatabase()
  for (const name of ['ana', 'chefe']) {
    await request(app).post('/auth/register').send({ acceptTerms: true, username: name, password: PASSWORD, email: `${name}@exemplo.test` })
  }
  await db.query("UPDATE librishelf.users SET role = 'admin' WHERE name = 'chefe'")
  ana = (await db.query("SELECT id FROM librishelf.users WHERE name = 'ana'")).rows[0].id
})

beforeEach(() => {
  resetSecurityEvents()
  testOutbox().length = 0
})

afterAll(async () => {
  await closeDatabase()
})

describe('eventos de segurança no log', () => {
  it('login recusado: conta e origem, sem o que foi digitado', async () => {
    const lines = await captureLogs(async () => {
      expect((await login('ana', 'errada-123')).statusCode).toBe(401)
      expect((await login('fantasma@exemplo.test', 'errada-123')).statusCode).toBe(401)
    })
    const events = lines.filter(line => line.meta?.event === 'login.failed')
    expect(events.map(line => [line.level, line.meta.userId])).toEqual([['warn', ana], ['warn', null]])
    expect(events[0].meta.origin).toMatch(/^[0-9a-f]{12}$/)
    expect(events[0].meta.origin).toBe(events[1].meta.origin)
    expect(JSON.stringify(lines)).not.toMatch(/fantasma|errada|127\.0\.0\.1/)
  })

  it('senha atual recusada na conta e na área administrativa', async () => {
    const chefe = tokenFrom(await login('chefe'))
    const lines = await captureLogs(async () => {
      await request(app).put('/auth/password').set('Authorization', `Bearer ${chefe}`).send({ currentPassword: 'errada-123', newPassword: 'outra-8842' })
      await request(app).post('/admin/unlock').set('Authorization', `Bearer ${chefe}`).send({ password: 'errada-123' })
    })
    expect(lines.map(line => line.meta?.event).filter(Boolean)).toEqual(['password.failed', 'admin.failed'])
  })

  it('muitas falhas viram um alerta em Admin → Erros, uma vez por janela', async () => {
    const { limit } = ALERTS['admin.failed']
    const chefe = tokenFrom(await login('chefe'))
    const attempt = () => request(app).post('/admin/unlock').set('Authorization', `Bearer ${chefe}`).send({ password: 'errada-123' })
    for (let i = 0; i < limit - 1; i++) await attempt()
    expect(await alerts()).toEqual([])

    await attempt()
    const rows = await waitFor(async () => { const found = await alerts(); return found.length ? found : null })
    expect(rows).toHaveLength(1)
    expect(rows[0].location).toBe('POST /admin/unlock')

    await attempt()
    const { rows: [{ occurrences }] } = await db.query("SELECT occurrences FROM librishelf.error_reports WHERE message LIKE 'Alerta de segurança%'")
    expect(occurrences).toBe(1)
  })
})

describe('troca de senha avisa o dono', () => {
  const subject = 'Sua senha do Librishelf foi trocada'

  it('pela Conta: e-mail e linha no log', async () => {
    const token = tokenFrom(await login('ana'))
    const lines = await captureLogs(async () => {
      const res = await request(app).put('/auth/password').set('Authorization', `Bearer ${token}`).send({ currentPassword: PASSWORD, newPassword: 'outra-8842' })
      expect(res.statusCode).toBe(200)
    })
    expect(lines.some(line => line.message === 'Senha trocada na Conta' && line.meta.userId === ana)).toBe(true)
    const mail = await waitFor(() => mailTo('ana@exemplo.test', subject))
    expect(mail.text).toContain('/forgot-password')
    expect(mail.text).not.toContain('outra-8842')
  })

  it('pelo link do e-mail também', async () => {
    await request(app).post('/auth/password/forgot').send({ email: 'ana@exemplo.test' })
    const link = await waitFor(() => mailTo('ana@exemplo.test', 'Redefinir sua senha do Librishelf'))
    const token = link.text.match(/#token=([A-Za-z0-9_-]+)/)[1]
    expect((await request(app).post('/auth/password/reset').send({ token, newPassword: PASSWORD })).statusCode).toBe(200)
    expect(await waitFor(() => mailTo('ana@exemplo.test', subject))).toBeTruthy()
  })
})
