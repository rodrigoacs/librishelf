import express from 'express'
import request from 'supertest'
import { loginAccountLimiter, mailAccountLimiter } from '../../middlewares/rateLimiter.js'

// Os limitadores ficam desligados com NODE_ENV=test
const NODE_ENV = process.env.NODE_ENV
beforeAll(() => { process.env.NODE_ENV = 'development' })
afterAll(() => { process.env.NODE_ENV = NODE_ENV })

function appWith(limiter, status = 200) {
  const app = express()
  app.set('trust proxy', 1)
  app.use(express.json())
  app.post('/', limiter, (req, res) => res.sendStatus(req.body.ok ? 200 : status))
  return app
}

let nextIp = 1
const post = (app, body) => request(app).post('/').set('X-Forwarded-For', `198.51.100.${nextIp++}`).send(body)
async function statuses(app, bodies) {
  const out = []
  for (const body of bodies) out.push((await post(app, body)).status)
  return out
}

describe('limite por conta, com um IP novo a cada pedido', () => {
  it('login: 20 senhas erradas por conta; caixa, espaço e "@" não abrem outra contagem', async () => {
    const app = appWith(loginAccountLimiter, 401)
    const wrong = await statuses(app, Array.from({ length: 20 }, (_, i) => ({ username: ['maria', ' MARIA ', '@Maria'][i % 3] })))
    expect(new Set(wrong)).toEqual(new Set([401]))

    const blocked = await post(app, { username: 'maria' })
    expect(blocked.status).toBe(429)
    expect(blocked.body.code).toBe('RATE_LIMIT_LOGIN')
    expect((await post(app, { username: 'joana' })).status).toBe(401)
  })

  it('login certo não gasta o limite', async () => {
    const app = appWith(loginAccountLimiter, 401)
    const right = await statuses(app, Array.from({ length: 30 }, () => ({ username: 'pedro', ok: true })))
    expect(new Set(right)).toEqual(new Set([200]))
  })

  it('esqueci a senha: 3 e-mails por hora para o mesmo endereço', async () => {
    const app = appWith(mailAccountLimiter)
    const sent = await statuses(app, ['ana@exemplo.test', 'ANA@exemplo.test', ' ana@exemplo.test', 'ana@exemplo.test'].map(email => ({ email })))
    expect(sent).toEqual([200, 200, 200, 429])
    expect((await post(app, { email: 'bia@exemplo.test' })).status).toBe(200)
  })
})
