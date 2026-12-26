import request from 'supertest'
import app from '../../app.js'
import { db } from '../../database/connection.js'
import { setSenders } from '../../services/pushGateway.js'
import { send } from '../../services/pushService.js'
import { clearDatabase, closeDatabase } from '../../utils/db.js'
import { confirmEmail } from '../helpers/confirmEmail.js'
import { waitFor } from '../helpers/waitFor.js'

const KEYS = ['APNS_KEY', 'APNS_KEY_ID', 'APNS_TEAM_ID', 'FCM_PROJECT_ID', 'FCM_CLIENT_EMAIL', 'FCM_PRIVATE_KEY']
const IPHONE = 'a'.repeat(64)
const ANDROID = `b:${'c'.repeat(80)}`

const tokens = {}
const ids = {}
const sent = []
let outcome = 'sent'

const call = (user, method, path, platform = 'ios') => request(app)[method](path)
  .set('Authorization', `Bearer ${tokens[user]}`).set('X-Librishelf-App', `${platform}/1.0.0`)
const pushJobs = async () => (await db.query("SELECT id, payload FROM librishelf.jobs WHERE type = 'push.send' ORDER BY id")).rows

async function login(name) {
  const res = await request(app).post('/auth/login').set('X-Librishelf-App', 'ios/1.0.0').send({ username: name, password: 'estante-7391' })
  tokens[name] = res.body.token
  ids[name] = res.body.user.id
}

/** Roda o último job de push da fila. */
const runLast = async () => send((await pushJobs()).at(-1).payload)

beforeAll(async () => {
  KEYS.forEach(key => { process.env[key] = 'teste' })
  const record = platform => async (token, message) => {
    sent.push({ platform, token, ...message })
    return { outcome, detail: outcome }
  }
  setSenders({ ios: record('ios'), android: record('android') })
  await clearDatabase()
  for (const name of ['ana', 'bia']) {
    await request(app).post('/auth/register').send({ acceptTerms: true, username: name, password: 'estante-7391', email: `${name}@example.com` })
    await confirmEmail(name)
    await login(name)
    await call(name, 'patch', '/auth/me/visibility').send({ showActivity: true })
  }
}, 30_000)

beforeEach(() => {
  sent.length = 0
  outcome = 'sent'
})

afterAll(async () => {
  KEYS.forEach(key => { delete process.env[key] })
  setSenders(null)
  await closeDatabase()
})

describe('Aparelho e opções', () => {
  it('só o app registra, com token válido', async () => {
    const web = await request(app).put('/push/device').set('Authorization', `Bearer ${tokens.ana}`).send({ token: IPHONE })
    expect(web.body.code).toBe('APP_ONLY')
    expect((await call('ana', 'put', '/push/device').send({ token: 'curto' })).body.code).toBe('PUSH_TOKEN_INVALID')
    expect((await call('ana', 'put', '/push/device').send({ token: IPHONE, locale: 'pt' })).statusCode).toBe(204)
    expect((await call('ana', 'put', '/push/device', 'android').send({ token: ANDROID, locale: 'en' })).statusCode).toBe(204)
  })

  it('opções começam ligadas e validam o tipo', async () => {
    expect((await call('ana', 'get', '/push')).body).toEqual({ follows: true, loans: true, activity: true })
    expect((await call('ana', 'patch', '/push').send({ follows: 'sim' })).statusCode).toBe(400)
    expect((await call('ana', 'patch', '/push').send({ loans: false })).body).toEqual({ follows: true, loans: false, activity: true })
  })
})

describe('Pedido para seguir', () => {
  it('avisa cada aparelho no idioma dele', async () => {
    await call('bia', 'post', '/social/follow/ana')
    expect(await waitFor(async () => (await pushJobs()).length === 1)).toBe(true)
    expect(await runLast()).toMatchObject({ sent: 2 })
    expect(sent.find(item => item.platform === 'ios')).toMatchObject({ body: 'bia pediu para seguir você.', path: '/community?tab=requests' })
    expect(sent.find(item => item.platform === 'android').body).toBe('bia asked to follow you.')
  })

  it('desligado nas opções: não sai', async () => {
    await call('ana', 'patch', '/push').send({ follows: false })
    expect(await runLast()).toEqual({ skipped: 'aviso desligado' })
    await call('ana', 'patch', '/push').send({ follows: true })
  })

  it('falha passageira repete só para quem faltou', async () => {
    outcome = 'retry'
    const before = (await pushJobs()).length
    await send({ ...(await pushJobs())[0].payload, only: [IPHONE] })
    const jobs = await pushJobs()
    expect(jobs).toHaveLength(before + 1)
    expect(jobs.at(-1).payload).toMatchObject({ only: [IPHONE], round: 2 })
  })

  it('aparelho que não existe mais sai da lista', async () => {
    outcome = 'dead'
    expect(await send({ ...(await pushJobs())[0].payload, only: [ANDROID] })).toMatchObject({ removed: 1 })
    expect((await db.query('SELECT token FROM librishelf.push_devices')).rows).toEqual([{ token: IPHONE }])
  })

  it('pedido cancelado antes do envio: não sai', async () => {
    await call('bia', 'delete', '/social/follow/ana')
    expect(await send((await pushJobs())[0].payload)).toEqual({ skipped: 'não vale mais' })
  })
})

describe('Seguir na hora', () => {
  it('avisa quem ganhou o seguidor', async () => {
    outcome = 'sent'
    await call('ana', 'patch', '/auth/me/visibility').send({ isPublic: true })
    await call('bia', 'post', '/social/follow/ana')
    expect(await waitFor(async () => (await pushJobs()).at(-1).payload.kind === 'follower')).toBe(true)
    await runLast()
    expect(sent.at(-1)).toMatchObject({ body: 'bia começou a seguir você.', path: '/community?tab=followers' })
    await call('bia', 'delete', '/social/follow/ana')
    await call('ana', 'patch', '/auth/me/visibility').send({ isPublic: false })
  })
})

describe('Curtidas e comentários', () => {
  it('junta tudo num aviso, não repete e respeita a opção', async () => {
    await call('ana', 'patch', '/auth/me/visibility').send({ isPublic: true })
    await call('bia', 'post', '/social/follow/ana')
    const { body: { bookId } } = await call('ana', 'post', '/library').field({ title: 'Duna', authors: 'Frank Herbert' })
    await call('ana', 'patch', `/library/${bookId}/status`).send({ status: 'read' })
    const reading = (await db.query('SELECT id FROM librishelf.readings WHERE book_id = $1', [bookId])).rows[0].id

    const before = (await pushJobs()).filter(job => job.payload.kind === 'activity').length
    await call('bia', 'post', `/posts/read/${reading}/comments`).send({ body: 'Que livro.' })
    await call('bia', 'post', `/posts/read/${reading}/comments`).send({ body: 'Vou reler.' })
    const jobs = (await pushJobs()).filter(job => job.payload.kind === 'activity')
    expect(jobs.length - before).toBeGreaterThanOrEqual(1)

    outcome = 'retry'
    await send(jobs.at(-1).payload)
    expect(sent.at(-1)).toMatchObject({ title: 'Duna', body: 'bia: Vou reler.', path: `/community?post=read-${reading}` })
    outcome = 'sent'
    expect(await runLast()).toMatchObject({ sent: 1 }) // a nova tentativa leva o mesmo aviso
    expect(await send({ kind: 'activity', userId: ids.ana })).toEqual({ skipped: 'não vale mais' })

    // Spoiler não vai para a tela bloqueada
    await call('bia', 'post', `/posts/read/${reading}/comments`).send({ body: 'Ele era o pai.', hasSpoiler: true })
    expect(await send({ kind: 'activity', userId: ids.ana })).toMatchObject({ sent: 1 })
    expect(sent.at(-1)).toMatchObject({ title: 'Duna', body: 'bia comentou.' })

    await call('bia', 'post', `/posts/read/${reading}/like`)
    await call('ana', 'patch', '/push').send({ activity: false })
    expect(await send({ kind: 'activity', userId: ids.ana })).toEqual({ skipped: 'aviso desligado' })
    await call('ana', 'patch', '/push').send({ activity: true })
    await call('bia', 'delete', '/social/follow/ana')
    await call('ana', 'patch', '/auth/me/visibility').send({ isPublic: false })
  })
})

describe('Sair', () => {
  it('o aparelho para de receber; outra conta nele passa a receber as dela', async () => {
    await call('ana', 'post', '/auth/logout')
    await call('bia', 'post', '/social/follow/ana')
    expect(await send({ kind: 'request', userId: ids.ana, actorId: ids.bia })).toEqual({ skipped: 'sem aparelho' })

    await call('bia', 'put', '/push/device').send({ token: IPHONE })
    const { rows } = await db.query('SELECT user_id FROM librishelf.push_devices WHERE token = $1', [IPHONE])
    expect(rows).toEqual([{ user_id: ids.bia }])
  })
})
