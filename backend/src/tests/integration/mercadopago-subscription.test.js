import request from 'supertest'
import app from '../../app.js'
import { db } from '../../database/connection.js'
import { tokenFrom } from '../helpers/authToken.js'
import { confirmEmail } from '../helpers/confirmEmail.js'
import { clearDatabase, closeDatabase } from '../../utils/db.js'
import { setFetch, API_URL } from '../../services/mercadoPago.js'
import { sign, buildManifest } from '../../utils/mercadoPagoSignature.js'
import { addMonth, GRACE_DAYS } from '../../services/subscriptionRules.js'
import * as queue from '../../jobs/queue.js'
import { drain } from '../../jobs/worker.js'
import { retryStuckWebhooks } from '../../jobs/handlers/webhooks.js'
import * as vanguarda from '../../services/vanguardaService.js'
import { waitFor } from '../helpers/waitFor.js'

const PASSWORD = 'estante-7391'
const SECRET = 'segredo-do-webhook-de-teste'
const DAY_MS = 24 * 60 * 60 * 1000
const tokens = {}
const ids = {}
const auth = name => ({ Authorization: `Bearer ${tokens[name]}` })

// Mercado Pago falso
const mp = { preapprovals: new Map(), invoices: new Map(), payments: new Map(), bodies: [], canceled: [], refunds: [], failCancel: false, failRefund: false, seq: 5000 }
const next = () => String(++mp.seq)

setFetch(async (url, options = {}) => {
  const path = url.replace(API_URL, '')
  const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
  const method = options.method || 'GET'

  if (path === '/preapproval' && method === 'POST') {
    const body = JSON.parse(options.body)
    const id = `pre${next()}`
    mp.bodies.push(body)
    mp.preapprovals.set(id, { id, status: 'pending', external_reference: body.external_reference, auto_recurring: body.auto_recurring, init_point: `https://mp.test/subscriptions/checkout?preapproval_id=${id}` })
    return json(201, mp.preapprovals.get(id))
  }
  if (path === '/checkout/preferences' && method === 'POST') {
    return json(201, { id: `pref${next()}`, init_point: 'https://mp.test/checkout' })
  }
  let match = path.match(/^\/preapproval\/([\w-]+)$/)
  if (match) {
    const pre = mp.preapprovals.get(match[1])
    if (!pre) return json(404, { message: 'not found' })
    if (method === 'PUT') {
      if (mp.failCancel) return json(500, { message: 'internal_error' })
      if (pre.status === 'cancelled') return json(400, { message: 'You can not modify a cancelled preapproval.' })
      Object.assign(pre, JSON.parse(options.body))
      mp.canceled.push(pre.id)
    }
    return json(200, pre)
  }
  match = path.match(/^\/authorized_payments\/(\d+)$/)
  if (match) {
    const invoice = mp.invoices.get(match[1])
    return invoice ? json(200, invoice) : json(404, { message: 'not found' })
  }
  if (path.startsWith('/authorized_payments/search')) {
    const preapprovalId = new URL(url).searchParams.get('preapproval_id')
    return json(200, { results: [...mp.invoices.values()].filter(i => i.preapproval_id === preapprovalId) })
  }
  if (path.startsWith('/v1/payments/search')) {
    const reference = new URL(url).searchParams.get('external_reference')
    return json(200, { results: [...mp.payments.values()].filter(p => p.external_reference === reference) })
  }
  const refund = path.match(/^\/v1\/payments\/(\d+)\/refunds$/)
  if (refund && method === 'POST') {
    const payment = mp.payments.get(refund[1])
    if (!payment) return json(404, { message: 'Payment not found' })
    if (mp.failRefund) return json(500, { message: 'internal_error' })
    mp.refunds.push({ id: refund[1], key: options.headers['X-Idempotency-Key'], body: JSON.parse(options.body) })
    payment.status = 'refunded'
    return json(201, { id: 9000 + mp.refunds.length, payment_id: Number(refund[1]), status: 'approved' })
  }
  match = path.match(/^\/v1\/payments\/(\d+)$/)
  if (match) {
    const payment = mp.payments.get(match[1])
    return payment ? json(200, payment) : json(404, { message: 'not found' })
  }
  return json(404, { message: 'rota desconhecida no mock' })
})

/** Cobrança do mês: authorized_payment + payment (sem external_reference, como pode vir) */
function charge(preapprovalId, { status = 'approved', amount = 6.9, withReference = false } = {}) {
  const paymentId = next()
  mp.payments.set(paymentId, {
    id: Number(paymentId), status, status_detail: status === 'approved' ? 'accredited' : 'cc_rejected_other_reason',
    external_reference: withReference ? mp.preapprovals.get(preapprovalId).external_reference : null,
    transaction_amount: amount, currency_id: 'BRL', payment_method_id: 'master', payment_type_id: 'credit_card',
    date_created: new Date().toISOString(), date_approved: status === 'approved' ? new Date().toISOString() : null,
    card: { last_four_digits: '1234' }
  })
  const invoiceId = next()
  mp.invoices.set(invoiceId, { id: Number(invoiceId), preapproval_id: preapprovalId, type: 'scheduled', status: 'processed', payment: { id: Number(paymentId), status } })
  return { paymentId, invoiceId }
}

function webhook(topic, resourceId, eventId = `evt-${topic}-${resourceId}-${Math.random()}`) {
  const ts = String(Date.now())
  const signature = sign(buildManifest({ dataId: resourceId, requestId: 'req', ts }), SECRET)
  return request(app)
    .post(`/webhooks/mercadopago?data.id=${resourceId}&type=${topic}`)
    .set('x-signature', `ts=${ts},v1=${signature}`)
    .set('x-request-id', 'req')
    .send({ id: eventId, type: topic, action: `${topic}.updated`, data: { id: resourceId } })
}

/** Comprovantes de cancelamento na fila, do mais novo para o mais antigo */
const canceledEmails = async name => (await db.query(
  `SELECT payload FROM librishelf.jobs WHERE type = 'email.send' AND payload->>'kind' = 'subscription_canceled'
   AND (payload->>'userId')::int = $1 ORDER BY id DESC`, [ids[name]])).rows.map(row => row.payload)
const runJobs = () => drain('teste', { types: ['webhook.process', 'webhooks.retry', 'mercadopago.reconcile', 'subscription.stop'] })

async function signUp(name) {
  await request(app).post('/auth/register').send({ acceptTerms: true, username: name, password: PASSWORD, email: `${name}@example.com` })
  await confirmEmail(name)
  tokens[name] = tokenFrom(await request(app).post('/auth/login').send({ username: name, password: PASSWORD }))
  ids[name] = (await db.query('SELECT id FROM librishelf.users WHERE name = $1', [name])).rows[0].id
}

const me = async name => (await request(app).get('/auth/me').set(auth(name))).body.user
const monthly = async name => (await db.query("SELECT * FROM librishelf.entitlements WHERE user_id = $1 AND kind = 'monthly'", [ids[name]])).rows

/** Assina o mensal e autoriza no Mercado Pago. → id do preapproval */
async function subscribe(name) {
  const res = await request(app).post('/plan/checkout').set(auth(name)).send({ offer: 'monthly' })
  expect(res.status).toBe(201)
  const preapprovalId = new URL(res.body.url).searchParams.get('preapproval_id')
  mp.preapprovals.get(preapprovalId).status = 'authorized'
  await webhook('subscription_preapproval', preapprovalId)
  await runJobs()
  return { preapprovalId, reference: res.body.reference }
}

beforeAll(async () => {
  process.env.MP_ACCESS_TOKEN = 'TEST-token'
  process.env.MP_WEBHOOK_SECRET = SECRET
  await clearDatabase()
  for (const name of ['ana', 'bia', 'caio', 'davi', 'eva', 'fred']) await signUp(name)
})

afterAll(async () => {
  setFetch(null)
  delete process.env.MP_ACCESS_TOKEN
  delete process.env.MP_WEBHOOK_SECRET
  await closeDatabase()
})

describe('mensal', () => {
  test('cria a assinatura no cartão: mensal, R$ 6,90, status pending', async () => {
    const res = await request(app).post('/plan/checkout').set(auth('ana')).send({ offer: 'monthly' })
    expect(res.status).toBe(201)
    expect(res.body.url).toMatch(/subscriptions\/checkout/)
    expect(mp.bodies.at(-1)).toMatchObject({
      external_reference: res.body.reference,
      payer_email: 'ana@example.com',
      status: 'pending',
      auto_recurring: { frequency: 1, frequency_type: 'months', transaction_amount: 6.9, currency_id: 'BRL' }
    })
    expect(mp.bodies.at(-1).back_url).toContain(`/plan/return?result=subscription&ref=${res.body.reference}`)
  })

  test('autorizar sozinho ainda não dá Pro; a cobrança aprovada dá um mês + folga', async () => {
    const { preapprovalId } = await subscribe('bia')
    expect((await me('bia')).plan.pro).toBe(false)

    const { invoiceId } = charge(preapprovalId)
    await webhook('subscription_authorized_payment', invoiceId)
    await runJobs()

    const { plan } = await me('bia')
    expect(plan.current).toMatchObject({ kind: 'monthly', autoRenew: true, lifetime: false })
    const expected = addMonth(new Date()).getTime() + GRACE_DAYS * DAY_MS
    expect(Math.abs(new Date(plan.current.endsAt) - expected)).toBeLessThan(60_000)
  })

  test('mesma cobrança por dois tópicos (payment e authorized_payment) não estende duas vezes', async () => {
    const { preapprovalId, reference } = await subscribe('caio')
    const { paymentId, invoiceId } = charge(preapprovalId, { withReference: true })
    await webhook('payment', paymentId)
    await webhook('subscription_authorized_payment', invoiceId)
    await webhook('subscription_authorized_payment', invoiceId, 'evt-fixo')
    await webhook('subscription_authorized_payment', invoiceId, 'evt-fixo')
    await runJobs()

    const rows = await monthly('caio')
    expect(rows.length).toBe(1)
    const expected = addMonth(new Date()).getTime() + GRACE_DAYS * DAY_MS
    expect(Math.abs(new Date(rows[0].ends_at) - expected)).toBeLessThan(60_000)
    expect((await db.query('SELECT count(*)::int AS n FROM librishelf.payments WHERE external_id = $1', [paymentId])).rows[0].n).toBe(1)
    expect((await request(app).get(`/plan/checkout/${reference}`).set(auth('caio'))).body).toMatchObject({ state: 'active', subscription: true })
  })

  test('segundo mês soma a partir do fim do primeiro, sem acumular a folga', async () => {
    const [before] = await monthly('bia')
    const preapprovalId = before.external_id
    await webhook('subscription_authorized_payment', charge(preapprovalId).invoiceId)
    await runJobs()

    const [after] = await monthly('bia')
    const firstPaidEnd = new Date(before.ends_at).getTime() - GRACE_DAYS * DAY_MS
    expect(new Date(after.ends_at).getTime()).toBe(addMonth(new Date(firstPaidEnd)).getTime() + GRACE_DAYS * DAY_MS)
  })

  test('cobrança recusada não muda nada', async () => {
    const [before] = await monthly('bia')
    await webhook('subscription_authorized_payment', charge(before.external_id, { status: 'rejected' }).invoiceId)
    await runJobs()
    const [after] = await monthly('bia')
    expect(after.ends_at).toEqual(before.ends_at)
  })

  test('com assinatura ativa não abre outra', async () => {
    const res = await request(app).post('/plan/checkout').set(auth('bia')).send({ offer: 'monthly' })
    expect(res.status).toBe(409)
    expect(res.body.code).toBe('SUBSCRIPTION_ACTIVE')
  })

  test('cancelar em Conta: cancela no Mercado Pago, Pro até o fim do período pago', async () => {
    const [before] = await monthly('bia')
    const res = await request(app).post('/plan/subscription/cancel').set(auth('bia'))
    expect(res.status).toBe(200)
    expect(mp.canceled).toContain(before.external_id)
    expect(mp.preapprovals.get(before.external_id).status).toBe('cancelled')

    expect(res.body.plan).toMatchObject({ pro: true, current: { kind: 'monthly', autoRenew: false } })
    expect(res.body.plan.current.canceledAt).not.toBeNull()
    expect(new Date(res.body.endsAt).getTime()).toBe(new Date(before.ends_at).getTime() - GRACE_DAYS * DAY_MS)
    expect(await canceledEmails('bia')).toEqual([expect.objectContaining({ entitlementId: Number(before.id) })])

    // O webhook do cancelamento chega depois: não tira a folga de novo
    await webhook('subscription_preapproval', before.external_id)
    await runJobs()
    expect(new Date((await monthly('bia'))[0].ends_at).toISOString()).toBe(res.body.endsAt)

    expect((await request(app).post('/plan/subscription/cancel').set(auth('bia'))).body.code).toBe('SUBSCRIPTION_NOT_FOUND')
    expect(await canceledEmails('bia')).toHaveLength(1)
  })

  test('Mercado Pago cancela sozinho (3 cobranças recusadas): renovação desligada', async () => {
    const [row] = await monthly('caio')
    mp.preapprovals.get(row.external_id).status = 'cancelled'
    await webhook('subscription_preapproval', row.external_id)
    await runJobs()
    const [after] = await monthly('caio')
    expect(after.auto_renew).toBe(false)
    expect(new Date(after.ends_at).getTime()).toBe(new Date(row.ends_at).getTime() - GRACE_DAYS * DAY_MS)
  })

  test('cobrança atrasada depois do Pro vencer: volta a valer', async () => {
    const { preapprovalId } = await subscribe('davi')
    await webhook('subscription_authorized_payment', charge(preapprovalId).invoiceId)
    await runJobs()
    await db.query("UPDATE librishelf.entitlements SET status = 'expired', ends_at = now() - interval '1 day', starts_at = now() - interval '40 days' WHERE user_id = $1", [ids.davi])
    expect((await me('davi')).plan.pro).toBe(false)

    await webhook('subscription_authorized_payment', charge(preapprovalId).invoiceId)
    await runJobs()
    const [row] = await monthly('davi')
    expect(row.status).toBe('active')
    expect((await me('davi')).plan.pro).toBe(true)
  })

  test('histórico de cobranças em Conta', async () => {
    const res = await request(app).get('/plan/payments').set(auth('bia'))
    expect(res.status).toBe(200)
    expect(res.body.payments.map(p => p.status).sort()).toEqual(['approved', 'approved', 'rejected'])
    expect(res.body.payments[0]).toMatchObject({ offer: 'monthly', method: 'card', amountCents: 690 })
  })
})

describe('reconciliação', () => {
  test('acha cobrança e pagamento que nunca tiveram webhook', async () => {
    // Mensal autorizado e cobrado sem nenhum aviso
    const res = await request(app).post('/plan/checkout').set(auth('eva')).send({ offer: 'monthly' })
    const preapprovalId = new URL(res.body.url).searchParams.get('preapproval_id')
    mp.preapprovals.get(preapprovalId).status = 'authorized'
    charge(preapprovalId)

    // Anual pago por Pix sem aviso
    const annual = await request(app).post('/plan/checkout').set(auth('fred')).send({ offer: 'annual' })
    const paymentId = next()
    mp.payments.set(paymentId, {
      id: Number(paymentId), status: 'approved', external_reference: annual.body.reference, transaction_amount: 49.9,
      currency_id: 'BRL', payment_method_id: 'pix', payment_type_id: 'bank_transfer', date_approved: new Date().toISOString()
    })

    await queue.enqueue('mercadopago.reconcile')
    await runJobs()

    expect((await me('eva')).plan.current).toMatchObject({ kind: 'monthly' })
    expect((await me('fred')).plan.current).toMatchObject({ kind: 'annual' })
  })

  test('webhook parado há mais de 10 minutos volta para a fila', async () => {
    const { rows: [event] } = await db.query(
      `INSERT INTO librishelf.webhook_events (provider, event_id, topic, resource_id, payload, received_at)
       VALUES ('mercadopago', 'evt-perdido', 'merchant_order', '1', '{}', now() - interval '1 hour') RETURNING id`
    )
    await queue.enqueue('webhooks.retry')
    await runJobs()
    const { rows } = await db.query('SELECT processed_at, error FROM librishelf.webhook_events WHERE id = $1', [event.id])
    expect(rows[0].processed_at).not.toBeNull()
    expect(rows[0].error).toMatch(/ignorado/)
  })
})

describe('excluir a conta', () => {
  const deleteAccount = name => request(app).delete('/auth/me').set(auth(name)).send({ password: PASSWORD })
  const exists = async name => (await db.query('SELECT 1 FROM librishelf.users WHERE id = $1', [ids[name]])).rowCount === 1

  test('com o mensal ativo: cancela no Mercado Pago antes de excluir', async () => {
    await signUp('gabi')
    const { preapprovalId } = await subscribe('gabi')
    const { invoiceId } = charge(preapprovalId)
    await webhook('subscription_authorized_payment', invoiceId)
    await runJobs()

    const res = await deleteAccount('gabi')
    expect(res.status).toBe(204)
    expect(mp.canceled).toContain(preapprovalId)
    expect(mp.preapprovals.get(preapprovalId).status).toBe('cancelled')
    expect(await exists('gabi')).toBe(false)
  })

  test('Mercado Pago fora do ar: a conta não é excluída', async () => {
    await signUp('hugo')
    const { preapprovalId } = await subscribe('hugo')
    const { invoiceId } = charge(preapprovalId)
    await webhook('subscription_authorized_payment', invoiceId)
    await runJobs()

    mp.failCancel = true
    try {
      const res = await deleteAccount('hugo')
      expect(res.status).toBe(502)
      expect(res.body.code).toBe('SUBSCRIPTION_CANCEL_FAILED')
      expect(await exists('hugo')).toBe(true)
    } finally {
      mp.failCancel = false
    }

    expect((await deleteAccount('hugo')).status).toBe(204)
    expect(mp.canceled).toContain(preapprovalId)
  })

  test('checkout do mensal aberto e não pago também é cancelado', async () => {
    await signUp('ivo')
    const res = await request(app).post('/plan/checkout').set(auth('ivo')).send({ offer: 'monthly' })
    const preapprovalId = new URL(res.body.url).searchParams.get('preapproval_id')

    expect((await deleteAccount('ivo')).status).toBe(204)
    expect(mp.canceled).toContain(preapprovalId)
  })
})

describe('desistência do mensal', () => {
  const payments = async name => (await request(app).get('/plan/payments').set(auth(name))).body.payments

  test('primeira cobrança: cancela a assinatura e estorna; renovação não dá direito', async () => {
    await signUp('jade')
    const { preapprovalId } = await subscribe('jade')
    const first = charge(preapprovalId)
    await webhook('subscription_authorized_payment', first.invoiceId)
    await runJobs()

    // Segunda cobrança logo depois (renovação): sem botão
    const second = charge(preapprovalId)
    await webhook('subscription_authorized_payment', second.invoiceId)
    await runJobs()
    const list = await payments('jade')
    expect(list).toHaveLength(2)
    const byMp = async id => (await db.query('SELECT id FROM librishelf.payments WHERE external_id = $1', [id])).rows[0].id
    const firstId = Number(await byMp(first.paymentId))
    const secondId = Number(await byMp(second.paymentId))
    expect(list.find(p => p.id === secondId).withdrawableUntil).toBeNull()
    expect(list.find(p => p.id === firstId).withdrawableUntil).not.toBeNull()

    const renewal = await request(app).post(`/plan/payments/${secondId}/withdraw`).set(auth('jade'))
    expect(renewal.status).toBe(409)

    const res = await request(app).post(`/plan/payments/${firstId}/withdraw`).set(auth('jade'))
    expect(res.status).toBe(200)
    expect(res.body).toMatchObject({ subscriptionCanceled: true, entitlementRevoked: true })
    expect(res.body.plan.pro).toBe(false)
    expect(mp.canceled).toContain(preapprovalId)
    expect(mp.refunds.map(r => r.id)).toEqual([first.paymentId])
  })
})

// Assinatura que ainda cobra no Mercado Pago sem dar Pro agora: em atraso,
// agendada para depois do anual ou autorizada sem a primeira cobrança.
describe('assinatura viva sem Pro no momento', () => {
  const mpStatus = id => mp.preapprovals.get(id).status
  const cancelPlan = name => request(app).post('/plan/subscription/cancel').set(auth(name))
  const checkout = (name, offer) => request(app).post('/plan/checkout').set(auth(name)).send({ offer })
  const deleteAccount = name => request(app).delete('/auth/me').set(auth(name)).send({ password: PASSWORD })

  /** Cobrança do mês recusada e a folga já passou: o Mercado Pago segue tentando. */
  async function overdue(name) {
    await signUp(name)
    const { preapprovalId } = await subscribe(name)
    await webhook('subscription_authorized_payment', charge(preapprovalId).invoiceId)
    await runJobs()
    await db.query("UPDATE librishelf.entitlements SET status = 'expired', starts_at = now() - interval '40 days', ends_at = now() - interval '1 day' WHERE user_id = $1", [ids[name]])
    return preapprovalId
  }

  /** Mensal assinado com o anual em dia: a primeira cobrança espera ele acabar. */
  async function scheduled(name) {
    await signUp(name)
    await db.query("INSERT INTO librishelf.entitlements (user_id, kind, source, ends_at) VALUES ($1, 'annual', 'grant', now() + interval '30 days')", [ids[name]])
    const { preapprovalId, reference } = await subscribe(name)
    expect(new Date(mp.preapprovals.get(preapprovalId).auto_recurring.start_date).getTime()).toBeGreaterThan(Date.now() + 29 * DAY_MS)
    return { preapprovalId, reference }
  }

  test('em atraso: excluir a conta cancela no Mercado Pago', async () => {
    const preapprovalId = await overdue('kira')
    expect((await deleteAccount('kira')).status).toBe(204)
    expect(mpStatus(preapprovalId)).toBe('cancelled')
  })

  test('em atraso: dá para cancelar em Conta', async () => {
    const preapprovalId = await overdue('lia')
    expect((await cancelPlan('lia')).status).toBe(200)
    expect(mpStatus(preapprovalId)).toBe('cancelled')
  })

  test('em atraso: assinar de novo encerra a antiga (nunca duas cobrando)', async () => {
    const preapprovalId = await overdue('mel')
    expect((await checkout('mel', 'monthly')).status).toBe(201)
    expect(mpStatus(preapprovalId)).toBe('cancelled')
  })

  test('agendada: o retorno diz que está agendada, mesmo depois do prazo do checkout', async () => {
    const { reference } = await scheduled('nina')
    await db.query("UPDATE librishelf.offer_reservations SET expires_at = now() - interval '1 minute' WHERE reference = $1", [reference])
    await queue.enqueue('reservations.release', {}, { dedupeKey: 'release-agendada' })
    await drain('teste', { types: ['reservations.release'] })
    const { body } = await request(app).get(`/plan/checkout/${reference}`).set(auth('nina'))
    expect(body.state).toBe('scheduled')

    // Dia da primeira cobrança = fim do anual, em Conta e no retorno
    const { plan } = await me('nina')
    expect(plan.current.kind).toBe('annual')
    expect(plan.subscription).toEqual({ status: 'scheduled', nextChargeAt: plan.current.endsAt })
    expect(body.startsAt).toBe(plan.current.endsAt)
    // Ainda não foi pago: não é "o próximo Pro"
    expect(plan.next).toBeNull()
  })

  test('agendada: não abre outra, dá para cancelar, e excluir a conta cancela', async () => {
    const first = await scheduled('olga')
    expect((await checkout('olga', 'monthly')).body.code).toBe('SUBSCRIPTION_ACTIVE')
    expect((await cancelPlan('olga')).status).toBe(200)
    // Ainda não dava Pro: o e-mail não promete uma data
    expect(await canceledEmails('olga')).toEqual([expect.objectContaining({ entitlementId: null })])
    expect(mpStatus(first.preapprovalId)).toBe('cancelled')

    const second = await scheduled('pia')
    expect((await deleteAccount('pia')).status).toBe(204)
    expect(mpStatus(second.preapprovalId)).toBe('cancelled')
  })

  test('comprar o anual com o mensal ativo encerra a renovação do mensal', async () => {
    await signUp('rita')
    const { preapprovalId } = await subscribe('rita')
    await webhook('subscription_authorized_payment', charge(preapprovalId).invoiceId)
    await runJobs()

    const { body } = await checkout('rita', 'annual')
    const paymentId = next()
    mp.payments.set(paymentId, {
      id: Number(paymentId), status: 'approved', external_reference: body.reference, transaction_amount: 49.9,
      currency_id: 'BRL', payment_method_id: 'pix', payment_type_id: 'bank_transfer', date_approved: new Date().toISOString()
    })
    await webhook('payment', paymentId)
    await runJobs()
    expect(mpStatus(preapprovalId)).toBe('cancelled')

    // Sem buraco nem folga: o ano começa quando o mês pago acaba
    const rows = (await db.query('SELECT kind, starts_at, ends_at FROM librishelf.entitlements WHERE user_id = $1', [ids.rita])).rows
    const [month, year] = ['monthly', 'annual'].map(kind => rows.find(row => row.kind === kind))
    expect(year.starts_at.getTime()).toBe(month.ends_at.getTime())

    // O retorno fala do anual; Conta mostra o mensal e o que vem depois
    const start = year.starts_at.toISOString()
    const end = year.ends_at.toISOString()
    const { body: result } = await request(app).get(`/plan/checkout/${body.reference}`).set(auth('rita'))
    expect(result).toMatchObject({ state: 'active', startsAt: start, endsAt: end, renewsAt: null })
    const { plan } = await me('rita')
    expect(plan).toMatchObject({ current: { kind: 'monthly', autoRenew: false }, next: { kind: 'annual', startsAt: start, endsAt: end }, subscription: null })
  })

  test('pausada e reativada no Mercado Pago: volta a renovar e dá para cancelar', async () => {
    await signUp('sara')
    const { preapprovalId } = await subscribe('sara')
    await webhook('subscription_authorized_payment', charge(preapprovalId).invoiceId)
    await runJobs()
    const [before] = await monthly('sara')
    for (const status of ['paused', 'authorized']) {
      mp.preapprovals.get(preapprovalId).status = status
      await webhook('subscription_preapproval', preapprovalId)
      await runJobs()
    }
    const [after] = await monthly('sara')
    expect(after).toMatchObject({ auto_renew: true, canceled_at: null, ends_at: before.ends_at })
    expect((await cancelPlan('sara')).status).toBe(200)
  })

  test('a data mostrada é a da próxima cobrança, sem a folga', async () => {
    await signUp('tina')
    const { preapprovalId } = await subscribe('tina')
    await webhook('subscription_authorized_payment', charge(preapprovalId).invoiceId)
    await runJobs()
    const { plan } = await me('tina')
    expect(Math.abs(new Date(plan.current.renewsAt) - addMonth(new Date()))).toBeLessThan(60_000)
    expect((await cancelPlan('tina')).body.endsAt).toBe(plan.current.renewsAt)
  })
})

describe('cobrança que não pode continuar', () => {
  const reports = async text => (await db.query('SELECT source, message, occurrences FROM librishelf.error_reports WHERE message ILIKE $1', [`%${text}%`])).rows
  const planOf = async name => (await me(name)).plan

  /** Mensal pago, com o Pro ativo. → { preapprovalId, paymentId } */
  async function paying(name) {
    await signUp(name)
    const { preapprovalId, reference } = await subscribe(name)
    const { paymentId, invoiceId } = charge(preapprovalId)
    await webhook('subscription_authorized_payment', invoiceId)
    await runJobs()
    return { preapprovalId, paymentId, reference }
  }

  test('ganhou a Vanguarda pagando o mensal: a renovação para', async () => {
    const { preapprovalId } = await paying('vera')
    expect((await planOf('vera')).subscription.status).toBe('active')
    await db.query("INSERT INTO librishelf.books (user_id, title) SELECT $1, 'Livro ' || n FROM generate_series(1, 10) n", [ids.vera])
    expect((await vanguarda.check(ids.vera)).status).toBe('granted')
    await runJobs()
    expect(mp.preapprovals.get(preapprovalId).status).toBe('cancelled')
    expect(await planOf('vera')).toMatchObject({ pro: true, current: { lifetime: true }, subscription: null })
  })

  test('estorno feito no painel do Mercado Pago: tira o Pro e para de cobrar', async () => {
    const { preapprovalId, paymentId } = await paying('wes')
    mp.payments.get(paymentId).status = 'refunded'
    await webhook('payment', paymentId)
    await runJobs()
    expect(mp.preapprovals.get(preapprovalId).status).toBe('cancelled')
    expect(await planOf('wes')).toMatchObject({ pro: false, subscription: null })
  })

  test('cobrança aprovada depois de o Pro ser estornado: problema registrado e assinatura parada', async () => {
    const { preapprovalId } = await paying('xico')
    await db.query("UPDATE librishelf.entitlements SET status = 'refunded' WHERE external_id = $1", [preapprovalId])
    await webhook('subscription_authorized_payment', charge(preapprovalId).invoiceId)
    await runJobs()
    expect(mp.preapprovals.get(preapprovalId).status).toBe('cancelled')
    expect(await reports('conferir e reembolsar')).toEqual([expect.objectContaining({ source: 'webhook' })])
  })

  test('cobrança de conta que não existe mais: fica registrada para alguém olhar', async () => {
    mp.preapprovals.set('preorfa', { id: 'preorfa', status: 'authorized', external_reference: null })
    await webhook('subscription_authorized_payment', charge('preorfa').invoiceId)
    await runJobs()
    expect(await reports('sem conta no Librishelf')).toHaveLength(1)
  })

  test('já cancelada no Mercado Pago: cancelar em Conta também funciona', async () => {
    const { preapprovalId } = await paying('yara')
    mp.preapprovals.get(preapprovalId).status = 'cancelled'
    const res = await request(app).post('/plan/subscription/cancel').set(auth('yara'))
    expect(res.status).toBe(200)
    expect(res.body.plan).toMatchObject({ pro: true, subscription: null, current: { autoRenew: false } })
  })
})

describe('volta do Mercado Pago sem aviso ainda', () => {
  async function authorizeSilently(name) {
    await signUp(name)
    const res = await request(app).post('/plan/checkout').set(auth(name)).send({ offer: 'monthly' })
    const preapprovalId = new URL(res.body.url).searchParams.get('preapproval_id')
    mp.preapprovals.get(preapprovalId).status = 'authorized'
    return { preapprovalId, reference: res.body.reference }
  }

  test('a conferência acha a cobrança mesmo sem payment_id na URL', async () => {
    const { preapprovalId, reference } = await authorizeSilently('zeca')
    const sync = () => request(app).post(`/plan/checkout/${reference}/sync`).set(auth('zeca')).send({})

    // Autorizada, sem cobrança ainda: em processamento, não "nada foi cobrado"
    expect((await sync()).body).toMatchObject({ state: 'processing', plan: { pro: false, subscription: { status: 'processing' } } })

    charge(preapprovalId)
    expect((await sync()).body).toMatchObject({ state: 'active', plan: { pro: true, subscription: { status: 'active' } } })
  })

  test('clicar em assinar de novo não cancela a que acabou de ser paga nem abre outra', async () => {
    const { preapprovalId } = await authorizeSilently('alba')
    charge(preapprovalId)
    const again = await request(app).post('/plan/checkout').set(auth('alba')).send({ offer: 'monthly' })
    expect(again.body.code).toBe('SUBSCRIPTION_ACTIVE')
    expect(mp.preapprovals.get(preapprovalId).status).toBe('authorized')
    expect((await me('alba')).plan.pro).toBe(true)
  })

  test('checkout abandonado: assinar de novo abre outro e cancela o anterior', async () => {
    await signUp('beto')
    const open = () => request(app).post('/plan/checkout').set(auth('beto')).send({ offer: 'monthly' })
    const first = new URL((await open()).body.url).searchParams.get('preapproval_id')
    // Mesmo com a reserva já vencida aqui, a página antiga ainda aceitaria o cartão
    await db.query("UPDATE librishelf.offer_reservations SET status = 'released' WHERE preference_id = $1", [first])
    expect((await open()).status).toBe(201)
    expect(await waitFor(() => mp.preapprovals.get(first).status === 'cancelled')).toBe(true)
  })
})

describe('webhooks parados', () => {
  test('o que ainda está na fila não é enfileirado de novo', async () => {
    const { rows: [event] } = await db.query(
      `INSERT INTO librishelf.webhook_events (provider, event_id, topic, resource_id, payload, received_at)
       VALUES ('mercadopago', 'evt-na-fila', 'merchant_order', '1', '{}', now() - interval '1 hour') RETURNING id`
    )
    await queue.enqueue('webhook.process', { eventId: event.id }, { runAt: new Date(Date.now() + DAY_MS) })
    expect(await retryStuckWebhooks()).toEqual({ requeued: 0 })
  })
})
