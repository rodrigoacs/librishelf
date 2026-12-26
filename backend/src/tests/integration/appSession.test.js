import jwt from 'jsonwebtoken'
import request from 'supertest'
import app from '../../app.js'
import { clearDatabase, closeDatabase } from '../../utils/db.js'
import { issueMediaToken } from '../../utils/sessionToken.js'
import { tokenFrom } from '../helpers/authToken.js'

const APP = 'android/1.0.0'
const DAY = 24 * 60 * 60
const reader = { username: 'leitora', password: 'estante-7391', email: 'leitora@example.com', acceptTerms: true }

const fromApp = (method, path, token) => {
  const req = request(app)[method](path).set('X-Librishelf-App', APP)
  return token ? req.set('Authorization', `Bearer ${token}`) : req
}
const login = async () => (await fromApp('post', '/auth/login').send(reader)).body.token

/** O mesmo token, emitido `days` dias atrás. */
function aged(token, days) {
  const { iat, exp, ...claims } = jwt.decode(token)
  return jwt.sign({ ...claims, iat: iat - days * DAY, exp: exp - days * DAY }, process.env.SECRET_KEY)
}

beforeAll(async () => {
  await clearDatabase()
  await request(app).post('/auth/register').send(reader)
}, 30_000)

afterAll(async () => {
  delete process.env.APP_MIN_VERSION
  await closeDatabase()
})

describe('Sessão do app', () => {
  it('login devolve token de 90 dias no corpo, sem cookie', async () => {
    const res = await fromApp('post', '/auth/login').send(reader)
    expect(res.statusCode).toBe(200)
    expect(res.headers['set-cookie']).toBeUndefined()
    const { iat, exp, app: isApp } = jwt.decode(res.body.token)
    expect(isApp).toBe(true)
    expect(exp - iat).toBe(90 * DAY)
  })

  it('/auth/me traz o token de imagens só para o app', async () => {
    const mobile = await fromApp('get', '/auth/me', await login())
    expect(mobile.body.session.mediaToken).toEqual(expect.any(String))
    expect(mobile.body.session.token).toBeUndefined()

    const web = await request(app).post('/auth/login').send(reader)
    const me = await request(app).get('/auth/me').set('Authorization', `Bearer ${tokenFrom(web)}`)
    expect(me.body.session).toBeUndefined()
  })

  it('depois de uma semana renova, e sair encerra a cópia antiga e a nova', async () => {
    const old = aged(await login(), 8)
    const { body } = await fromApp('get', '/auth/me', old)
    expect(jwt.decode(body.session.token).jti).toBe(jwt.decode(old).jti)

    await fromApp('post', '/auth/logout', body.session.token)
    expect((await fromApp('get', '/auth/me', old)).body.code).toBe('SESSION_REVOKED')
    expect((await fromApp('get', '/auth/me', body.session.token)).body.code).toBe('SESSION_REVOKED')
  })

  it('token do site não vira sessão longa mandando o cabeçalho do app', async () => {
    const web = aged(tokenFrom(await request(app).post('/auth/login').send(reader)), 6)
    const { iat, exp, ...claims } = jwt.decode(web)
    const oldWeb = jwt.sign({ ...claims, iat: iat - 3 * DAY, exp }, process.env.SECRET_KEY)
    const me = await fromApp('get', '/auth/me', oldWeb)
    expect(me.statusCode).toBe(200)
    expect(me.body.session.token).toBeUndefined()
  })

  it('app abaixo da versão mínima recebe 426', async () => {
    process.env.APP_MIN_VERSION = '1.0.1'
    const res = await fromApp('get', '/ping')
    delete process.env.APP_MIN_VERSION
    expect(res.statusCode).toBe(426)
    expect(res.body.code).toBe('APP_UPDATE_REQUIRED')
  })
})

describe('Imagens privadas no app', () => {
  // ISBN: rota de imagem atrás de authenticateToken; código 400 = passou da sessão
  const image = '/isbn/cover/0'

  it('o token de imagens vale na imagem e em mais nada', async () => {
    const { body } = await fromApp('get', '/auth/me', await login())
    const media = encodeURIComponent(body.session.mediaToken)

    expect((await request(app).get(image)).statusCode).toBe(401)
    expect((await request(app).get(`${image}?media=${media}`)).statusCode).not.toBe(401)
    expect((await request(app).get(`/auth/me?media=${media}`)).statusCode).toBe(401)
    expect((await request(app).get('/auth/me').set('Authorization', `Bearer ${body.session.mediaToken}`)).statusCode).toBe(401)
  })

  it('o token de sessão não serve na URL, e sair derruba o de imagens', async () => {
    const token = await login()
    const media = encodeURIComponent((await fromApp('get', '/auth/me', token)).body.session.mediaToken)
    expect((await request(app).get(`${image}?media=${encodeURIComponent(token)}`)).statusCode).toBe(401)

    await fromApp('post', '/auth/logout', token)
    expect((await request(app).get(`${image}?media=${media}`)).statusCode).toBe(401)
  })

  it('sai igual o dia todo, para o cache valer', () => {
    const session = { id: 1, jti: 'abc', iat: 1_700_000_000 }
    expect(issueMediaToken(session)).toBe(issueMediaToken(session))
  })
})

describe('CORS do app', () => {
  it.each(['capacitor://localhost', 'https://localhost'])('aceita %s sem cookies', async origin => {
    const res = await request(app).get('/ping').set('Origin', origin)
    expect(res.headers['access-control-allow-origin']).toBe(origin)
    expect(res.headers['access-control-allow-credentials']).toBeUndefined()
  })
})
