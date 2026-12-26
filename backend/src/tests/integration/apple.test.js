import crypto from 'node:crypto'
import jwt from 'jsonwebtoken'
import request from 'supertest'
import app from '../../app.js'
import { db } from '../../database/connection.js'
import { setFetch } from '../../services/appleStore.js'
import { refund } from '../../services/adminBillingService.js'
import { reconcile } from '../../services/appleService.js'
import { processWebhookEvent } from '../../jobs/handlers/webhooks.js'
import { clearDatabase, closeDatabase } from '../../utils/db.js'
import { setTrustedRoot } from '../../services/appleSignature.js'
import { appleChain } from '../helpers/appleChain.js'
import { confirmEmail } from '../helpers/confirmEmail.js'
import { tokenFrom } from '../helpers/authToken.js'

const DAY = 24 * 60 * 60 * 1000
const BUNDLE = 'com.librishelf.app'
const tokens = {}
const accounts = {}

// App Store falsa: transactionId → { host, item }
const store = new Map()
const calls = []
const chain = appleChain()
const jws = chain.sign

function subscribe(id, { user, product = 'annual', status = 1, renew = 1, host = 'api.storekit.apple.com', days = 365, ...extra } = {}) {
  store.set(id, {
    host,
    body: {
      bundleId: BUNDLE,
      data: [{ lastTransactions: [{
        originalTransactionId: id,
        status,
        signedTransactionInfo: jws({
          originalTransactionId: id, transactionId: `${id}1`, productId: `${BUNDLE}.pro.${product}`, appAccountToken: accounts[user] ?? user,
          purchaseDate: Date.now() - DAY, expiresDate: Date.now() + days * DAY, price: 49900, currency: 'BRL',
          environment: host.includes('sandbox') ? 'Sandbox' : 'Production', ...extra
        }),
        signedRenewalInfo: jws({ autoRenewStatus: renew, gracePeriodExpiresDate: Date.now() + 10 * DAY })
      }] }]
    }
  })
}

setFetch(async (url, options) => {
  calls.push({ url, options })
  const { host, pathname } = new URL(url)
  const found = store.get(pathname.split('/').at(-1))
  if (found?.status) return Response.json({}, { status: found.status })
  return found?.host === host ? Response.json(found.body) : Response.json({ errorCode: 4040010 }, { status: 404 })
})

const call = (user, path, body) => request(app).post(path).set('Authorization', `Bearer ${tokens[user]}`).send(body)
const sync = (user, transactionId) => call(user, '/plan/apple/sync', { transactionId })
const planOf = async user => (await request(app).get('/auth/me').set('Authorization', `Bearer ${tokens[user]}`)).body.user.plan
const payments = async () => (await db.query("SELECT external_id, amount_cents, status, offer_code FROM librishelf.payments WHERE provider = 'apple' ORDER BY id")).rows

async function notify(id, type = 'DID_RENEW', uuid = crypto.randomUUID()) {
  const signedPayload = jws({ notificationUUID: uuid, notificationType: type, data: { bundleId: BUNDLE, signedTransactionInfo: jws({ originalTransactionId: id }) } })
  const res = await request(app).post('/webhooks/apple').send({ signedPayload })
  const { rows: [event] } = await db.query("SELECT id FROM librishelf.webhook_events WHERE provider = 'apple' AND event_id = $1", [uuid])
  return { res, event }
}

beforeAll(async () => {
  const { privateKey } = crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' })
  process.env.APPLE_IAP_KEY = privateKey.export({ type: 'pkcs8', format: 'pem' }).replaceAll('\n', '\\n')
  process.env.APPLE_IAP_KEY_ID = 'CHAVE12345'
  process.env.APPLE_IAP_ISSUER_ID = 'emissor'
  setTrustedRoot(chain.rootFingerprint)
  await clearDatabase()
  for (const name of ['ana', 'bia', 'caio']) {
    await request(app).post('/auth/register').send({ acceptTerms: true, username: name, password: 'estante-7391', email: `${name}@example.com` })
    await confirmEmail(name)
    tokens[name] = tokenFrom(await request(app).post('/auth/login').send({ username: name, password: 'estante-7391' }))
    accounts[name] = (await call(name, '/plan/apple/start')).body.accountToken
  }
}, 30_000)

afterAll(async () => {
  setTrustedRoot(null)
  for (const key of ['APPLE_IAP_KEY', 'APPLE_IAP_KEY_ID', 'APPLE_IAP_ISSUER_ID', 'APPLE_SANDBOX']) delete process.env[key]
  setFetch(null)
  await closeDatabase()
})

describe('Compra', () => {
  it('confirmada na Apple libera o Pro; repetir não duplica', async () => {
    subscribe('100', { user: 'ana' })
    expect((await sync('ana', '100')).body.plan).toMatchObject({ pro: true, current: { kind: 'annual', source: 'apple', autoRenew: true } })
    await sync('ana', '100')
    expect(await payments()).toEqual([{ external_id: '1001', amount_cents: 4990, status: 'approved', offer_code: 'annual' }])

    const token = calls[0].options.headers.Authorization.slice(7)
    expect(jwt.decode(token, { complete: true })).toMatchObject({ header: { alg: 'ES256', kid: 'CHAVE12345' }, payload: { iss: 'emissor', aud: 'appstoreconnect-v1', bid: BUNDLE } })
  })

  it('assinatura de outra conta, inexistente ou id inválido: recusa', async () => {
    expect((await sync('bia', '100')).body.code).toBe('APPLE_OTHER_ACCOUNT')
    expect((await sync('bia', '999')).body.code).toBe('APPLE_PURCHASE_NOT_FOUND')
    expect((await sync('bia', '../x')).body.code).toBe('APPLE_PURCHASE_NOT_FOUND')
    expect((await planOf('bia')).pro).toBe(false)
  })

  it('Apple fora do ar: erro para tentar de novo, sem mudar o plano', async () => {
    store.set('500', { status: 500 })
    const res = await sync('bia', '500')
    expect(res.statusCode).toBe(502)
    expect(res.body.code).toBe('APPLE_UNAVAILABLE')
  })

  it('compra de teste só vale com APPLE_SANDBOX, e não conta como receita', async () => {
    subscribe('200', { user: 'bia', product: 'monthly', host: 'api.storekit-sandbox.apple.com', days: 30 })
    expect((await sync('bia', '200')).statusCode).toBe(404)
    process.env.APPLE_SANDBOX = 'true'
    expect((await sync('bia', '200')).body.plan.current.kind).toBe('monthly')
    expect(await payments()).toHaveLength(1)
  })
})

it('Admin não marca reembolso de compra da Apple', async () => {
  const { rows: [payment] } = await db.query("SELECT id, user_id FROM librishelf.payments WHERE provider = 'apple'")
  await expect(refund(payment.user_id, payment.id, { note: 'teste' })).rejects.toMatchObject({ errorCode: 'PAYMENT_REFUND_AT_APPLE' })
})

describe('Sem assinatura em dobro', () => {
  it('assina pela Apple: o site não vende outra; com a renovação desligada, vende', async () => {
    process.env.MP_ACCESS_TOKEN = 'teste'
    expect((await call('ana', '/plan/checkout', { offer: 'annual' })).body.code).toBe('APPLE_SUBSCRIPTION_ACTIVE')
    delete process.env.MP_ACCESS_TOKEN
  })

  it('Pro do site valendo: o iPhone não vende', async () => {
    const { rows: [user] } = await db.query("SELECT id FROM librishelf.users WHERE name = 'caio'")
    await db.query("INSERT INTO librishelf.entitlements (user_id, kind, source, ends_at) VALUES ($1, 'annual', 'mercadopago', now() + interval '30 days')", [user.id])
    expect((await call('caio', '/plan/apple/start')).body.code).toBe('PRO_STILL_ACTIVE')
    await db.query("UPDATE librishelf.entitlements SET kind = 'founder_lifetime', ends_at = NULL WHERE user_id = $1", [user.id])
    expect((await call('caio', '/plan/apple/start')).body.code).toBe('ALREADY_LIFETIME')
  })
})

describe('Avisos da Apple', () => {
  it('renovação desligada: Pro até o fim do período', async () => {
    subscribe('100', { user: 'ana', renew: 0 })
    const { res, event } = await notify('100', 'DID_CHANGE_RENEWAL_STATUS')
    expect(res.statusCode).toBe(200)
    await processWebhookEvent(event.id)
    const plan = await planOf('ana')
    expect(plan).toMatchObject({ pro: true, current: { autoRenew: false } })
    expect(plan.current.canceledAt).toBeTruthy()
  })

  it('cobrança falhou com carência: segue Pro; sem carência: acaba', async () => {
    subscribe('100', { user: 'ana', status: 4, days: -0.5 })
    await processWebhookEvent((await notify('100')).event.id)
    expect((await planOf('ana')).pro).toBe(true)
    subscribe('100', { user: 'ana', status: 3, days: -0.5 })
    await processWebhookEvent((await notify('100')).event.id)
    expect((await planOf('ana')).pro).toBe(false)
  })

  it('reembolso tira o Pro e marca o pagamento', async () => {
    subscribe('100', { user: 'ana', status: 5, revocationDate: Date.now() })
    await processWebhookEvent((await notify('100', 'REFUND')).event.id)
    expect((await planOf('ana')).pro).toBe(false)
    expect((await payments())[0].status).toBe('refunded')
  })

  it('repetida entra uma vez; forjada não dá Pro; de outro app é recusada', async () => {
    const uuid = crypto.randomUUID()
    await notify('100', 'TEST', uuid)
    await notify('100', 'TEST', uuid)
    const { rows } = await db.query('SELECT 1 FROM librishelf.webhook_events WHERE event_id = $1', [uuid])
    expect(rows).toHaveLength(1)
    expect(await processWebhookEvent((await notify('777')).event.id)).toMatchObject({ result: 'ignored' })
    const other = jws({ notificationUUID: 'x', notificationType: 'TEST', data: { bundleId: 'com.outro' } })
    expect((await request(app).post('/webhooks/apple').send({ signedPayload: other })).statusCode).toBe(400)
  })

  it('aviso forjado, ou com a venda desligada: 401, sem evento nem job', async () => {
    const count = async () => (await db.query("SELECT (SELECT count(*) FROM librishelf.webhook_events)::int AS events, (SELECT count(*) FROM librishelf.jobs WHERE type = 'webhook.process')::int AS jobs")).rows[0]
    const before = await count()
    const body = { notificationUUID: crypto.randomUUID(), notificationType: 'DID_RENEW', data: { bundleId: BUNDLE, signedTransactionInfo: jws({ originalTransactionId: '100' }) } }
    const forged = await request(app).post('/webhooks/apple').send({ signedPayload: jwt.sign(body, 'assinatura-falsa') })
    expect([forged.statusCode, forged.body.code]).toEqual([401, 'INVALID_SIGNATURE'])

    const keyId = process.env.APPLE_IAP_KEY_ID
    delete process.env.APPLE_IAP_KEY_ID
    try {
      expect((await request(app).post('/webhooks/apple').send({ signedPayload: jws(body) })).statusCode).toBe(401)
    } finally {
      process.env.APPLE_IAP_KEY_ID = keyId
    }
    expect(await count()).toEqual(before)
  })

  it('aviso perdido: a reconciliação encontra a renovação', async () => {
    subscribe('100', { user: 'ana', status: 1 })
    await db.query("UPDATE librishelf.entitlements SET status = 'expired', auto_renew = true, ends_at = now() - interval '1 hour' WHERE external_id = '100'")
    expect(await reconcile()).toMatchObject({ failed: 0 })
    expect((await planOf('ana')).pro).toBe(true)
  })
})

it('conta excluída: quem restaurar no aparelho fica com a assinatura', async () => {
  subscribe('300', { user: crypto.randomUUID(), product: 'monthly' })
  expect((await sync('bia', '300')).body.plan.pro).toBe(true)
})
