import { db } from '../database/connection.js'
import { SUBSCRIPTION_QUERIES as s, CHECKOUT_QUERIES as q } from '../database/queries.js'
import { transaction } from '../repositories/proGrantRepository.js'
import * as mercadoPago from './mercadoPago.js'
import { enqueue } from '../jobs/queue.js'
import { PermanentJobError } from '../jobs/errors.js'
import { queuePaymentConfirmed, queueSubscriptionCanceled } from './billingEmailService.js'
import { withdrawableUntil } from './withdrawalRules.js'
import { GRACE_DAYS, GRACE_MS, addMonth, paidEnd, subscriptionState, blocksNewSubscription } from './subscriptionRules.js'
import { httpError } from '../utils/httpError.js'
import STATUS from '../utils/statusCodes.js'
import logger from '../utils/logger.js'

/**
 * Mensal: assinatura no cartão (preapproval sem plano, status pending →
 * init_point). O Pro sai a cada cobrança aprovada; cancelar não tira o Pro,
 * só a renovação. Folga e datas: subscriptionRules.js.
 *
 * "Viva" é a assinatura que ainda pode cobrar, mesmo sem dar Pro agora (em
 * atraso, agendada, à espera da primeira cobrança). Cancelar, excluir a conta
 * e assinar de novo olham para as vivas, nunca só para o Pro ativo: senão o
 * cartão seguiria sendo cobrado sem a pessoa ter como parar.
 */
export const STOP_JOB = 'subscription.stop'

/** Assinaturas vivas da conta (linhas de LIVE), a de maior prazo primeiro. */
export async function live(userId, client = db) {
  return (await client.query(s.LIVE, [userId])).rows
}

/** Para o /auth/me → { status, nextChargeAt } | null */
export async function stateOf(userId) {
  // Estornada ou revogada: já está sendo encerrada, não é mais da pessoa
  const row = (await live(userId)).find(item => !['refunded', 'canceled'].includes(item.status))
  return row ? subscriptionState(row) : null
}

/** Corpo do POST /preapproval para o mensal */
export function preapprovalBody({ reference, email, priceCents, backUrl, startDate }) {
  return {
    reason: 'Librishelf Pro mensal',
    external_reference: reference,
    payer_email: email,
    auto_recurring: {
      frequency: 1,
      frequency_type: 'months',
      transaction_amount: priceCents / 100,
      currency_id: 'BRL',
      ...(startDate ? { start_date: new Date(startDate).toISOString() } : {})
    },
    back_url: backUrl,
    status: 'pending'
  }
}

/**
 * Cobrança aprovada de uma assinatura, dentro da transação do pagamento.
 * O pagamento (row) já foi gravado; aqui o entitlement do preapproval nasce
 * ou ganha mais um mês. Só uma vez por pagamento (row.entitlement_id).
 */
export async function applyPayment(client, reservation, row) {
  if (row.entitlement_id) return { result: 'updated', paymentId: row.id }

  const preapprovalId = reservation.preference_id
  if (!preapprovalId) throw new Error(`Reserva ${reservation.id} do mensal sem preapproval`)

  const current = (await client.query(s.ENTITLEMENT_LOCK, [preapprovalId])).rows[0]
  const paid = (await client.query(q.ACTIVE_PAID, [reservation.user_id, GRACE_DAYS])).rows[0]
  const now = Date.now()

  // O mês novo começa no fim do mês pago atual (sem a folga), ou agora
  const currentPaidEnd = current?.status === 'active' ? paidEnd(current)?.getTime() ?? 0 : 0
  const otherPaid = !current && paid.paid_until ? new Date(paid.paid_until).getTime() : 0
  const base = new Date(Math.max(now, currentPaidEnd, otherPaid))
  // Cobrança que chegou depois do cancelamento: vale o mês, sem folga
  const endsAt = new Date(addMonth(base).getTime() + (current && !current.auto_renew ? 0 : GRACE_MS))

  let entitlementId
  if (current) {
    const updated = (await client.query(s.EXTEND_MONTHLY, [current.id, endsAt])).rows[0]
    if (!updated) {
      logger.error('Cobrança do mensal aprovada para assinatura revogada', { preapprovalId, paymentId: row.id, status: current.status })
      const reason = `Cobrança aprovada com o Pro ${current.status}; conferir e reembolsar`
      await client.query(q.SET_PAYMENT_PROBLEM, [row.id, reason])
      await queueStop(preapprovalId, `payment-${row.id}`, client)
      return { result: 'problem', paymentId: row.id, reason }
    }
    entitlementId = current.id
  } else {
    entitlementId = (await client.query(s.INSERT_MONTHLY, [reservation.user_id, new Date(now), endsAt, preapprovalId])).rows[0].id
  }

  await client.query(q.SET_PAYMENT_ENTITLEMENT, [row.id, entitlementId])
  await client.query(q.CONFIRM_RESERVATION, [reservation.id])
  await queuePaymentConfirmed(row.id, client)
  logger.info('Mensal renovado', { userId: reservation.user_id, preapprovalId, endsAt })
  return { result: 'granted', paymentId: row.id, entitlementId }
}

/** Webhook subscription_preapproval: assinatura autorizada, pausada ou cancelada */
export async function processPreapproval(preapprovalId) {
  let preapproval
  try {
    preapproval = await mercadoPago.getPreapproval(preapprovalId)
  } catch (err) {
    if (err.status === 404) throw new PermanentJobError(`Preapproval ${preapprovalId} não existe no Mercado Pago`)
    throw err
  }

  const id = String(preapproval.id ?? preapprovalId)
  return transaction(async (client) => {
    let reservation = (await client.query(s.RESERVATION_BY_PREAPPROVAL, [id])).rows[0]
    if (!reservation && preapproval.external_reference) {
      reservation = (await client.query(q.RESERVATION_LOCK, [preapproval.external_reference])).rows[0]
      if (reservation?.offer_code !== 'monthly') reservation = null
      if (reservation) await client.query(s.SET_PREAPPROVAL, [reservation.id, id])
    }
    if (!reservation) return { result: 'ignored', reason: 'assinatura desconhecida' }

    if (['cancelled', 'paused'].includes(preapproval.status)) {
      const canceled = await markStopped(id, client)
      logger.info('Assinatura mensal encerrada no Mercado Pago', { preapprovalId: id, status: preapproval.status, userId: reservation.user_id })
      return { result: 'canceled', status: preapproval.status, entitlementId: canceled?.id ?? null }
    }
    if (preapproval.status === 'authorized') await markAuthorized(client, reservation, preapproval, id)
    return { result: 'updated', status: preapproval.status }
  })
}

/**
 * Cartão autorizado. Sem cobrança ainda, a compra já aconteceu: a reserva fica
 * confirmada, e a que espera o Pro já pago acabar nasce com o início marcado
 * (a folga cobre o tempo até a primeira cobrança ser aprovada).
 */
async function markAuthorized(client, reservation, preapproval, preapprovalId) {
  const current = (await client.query(s.ENTITLEMENT_LOCK, [preapprovalId])).rows[0]
  if (current) {
    if (['refunded', 'canceled'].includes(current.status)) {
      // Pro estornado ou revogado e o cartão ainda sendo cobrado
      await queueStop(preapprovalId, `revoked-${current.id}`, client)
    } else if ((await client.query(s.RESUME_MONTHLY, [current.id, GRACE_DAYS])).rows[0]) {
      logger.info('Assinatura mensal retomada no Mercado Pago', { preapprovalId, userId: reservation.user_id })
    }
    return
  }

  await client.query(q.CONFIRM_RESERVATION, [reservation.id])
  const startsAt = new Date(preapproval.auto_recurring?.start_date ?? NaN)
  if (startsAt.getTime() > Date.now()) {
    // ends_at > starts_at é regra da tabela, mesmo com a folga zerada
    const endsAt = new Date(startsAt.getTime() + (GRACE_MS || 1000))
    await client.query(s.INSERT_MONTHLY, [reservation.user_id, startsAt, endsAt, preapprovalId])
    logger.info('Assinatura mensal agendada', { preapprovalId, userId: reservation.user_id, startsAt })
  }
}

/** Confere uma assinatura inteira na API: o estado e cada cobrança já feita. */
export async function syncPreapproval(preapprovalId, { processPayment }) {
  const result = await processPreapproval(preapprovalId)
  const invoices = await mercadoPago.searchAuthorizedPayments(preapprovalId)
  for (const invoice of invoices?.results || []) {
    if (invoice.payment?.id) await processAuthorizedPayment(String(invoice.id), { processPayment })
  }
  return result
}

/** Webhook subscription_authorized_payment: uma cobrança do mês */
export async function processAuthorizedPayment(authorizedPaymentId, { processPayment }) {
  let invoice
  try {
    invoice = await mercadoPago.getAuthorizedPayment(authorizedPaymentId)
  } catch (err) {
    if (err.status === 404) throw new PermanentJobError(`Cobrança ${authorizedPaymentId} não existe no Mercado Pago`)
    throw err
  }

  const paymentId = invoice.payment?.id
  // Agendada, ainda sem tentativa de pagamento: chega outro aviso depois
  if (!paymentId) return { result: 'ignored', reason: 'cobrança sem pagamento ainda', status: invoice.status }
  return processPayment(String(paymentId), { preapprovalId: invoice.preapproval_id ? String(invoice.preapproval_id) : null })
}

/**
 * Encerra no Mercado Pago. → true se encerrou agora; false se já não existia
 * ou já estava cancelada (nada mais a fazer nos dois casos).
 */
async function cancelAtProvider(preapprovalId) {
  try {
    await mercadoPago.cancelPreapproval(preapprovalId)
    return true
  } catch (err) {
    if (err.status === 404) return false
    if (err.status === 400 && (await mercadoPago.getPreapproval(preapprovalId))?.status === 'cancelled') return false
    throw err
  }
}

/** Registra aqui o fim da renovação. → entitlement, ou null se nunca houve cobrança */
async function markStopped(preapprovalId, client = db) {
  const row = (await client.query(s.CANCEL_MONTHLY, [preapprovalId, GRACE_DAYS])).rows[0]
  if (!row) await client.query(s.RELEASE_UNCHARGED, [preapprovalId])
  return row ?? null
}

/** Encerra a assinatura no Mercado Pago e aqui (job subscription.stop também). */
export async function stop(preapprovalId) {
  const canceled = await cancelAtProvider(preapprovalId)
  const entitlement = await markStopped(preapprovalId)
  logger.info('Assinatura mensal encerrada', { preapprovalId, canceled, userId: entitlement?.user_id })
  return entitlement
}

/** Encerra pela fila, na mesma transação do motivo (com novas tentativas). */
export function queueStop(preapprovalId, reason, client) {
  return enqueue(STOP_JOB, { preapprovalId }, { dedupeKey: `${STOP_JOB}:${preapprovalId}:${reason}`, maxAttempts: 8 }, client)
}

/**
 * Outro Pro passou a cobrir o mensal (anual, vitalício, Vanguarda): a
 * renovação para, senão a pessoa pagaria os dois. O mês já pago continua.
 */
export async function queueStopAll(userId, reason, client) {
  const rows = await live(userId, client)
  for (const row of rows) await queueStop(row.preapproval_id, reason, client)
  return rows.length
}

/** Botão "Cancelar assinatura" em Conta. → { endsAt } (null se ela não dava Pro agora) */
export async function cancel(userId) {
  const rows = await live(userId)
  if (!rows.length) throw httpError('Você não tem assinatura mensal ativa.', STATUS.NOT_FOUND, 'SUBSCRIPTION_NOT_FOUND')

  let paid = null
  for (const { preapproval_id: preapprovalId } of rows) {
    let row
    try {
      row = await stop(preapprovalId)
    } catch (err) {
      if (err.status === STATUS.SERVICE_UNAVAILABLE) throw err
      logger.error('Falha ao cancelar a assinatura no Mercado Pago', { userId, preapprovalId, message: err.message })
      throw httpError('Não foi possível cancelar a assinatura agora. Tente de novo em instantes.', STATUS.BAD_GATEWAY, 'SUBSCRIPTION_STOP_FAILED')
    }
    const givesPro = row?.status === 'active' && new Date(row.starts_at) <= new Date() && new Date(row.ends_at) > new Date()
    if (givesPro && (!paid || row.ends_at > paid.ends_at)) paid = row
  }
  logger.info('Assinatura mensal cancelada pela pessoa', { userId, total: rows.length })
  // Já está cancelada: sem o comprovante por e-mail, a tela ainda confirma
  await queueSubscriptionCanceled({ userId, preapprovalId: rows[0].preapproval_id, entitlementId: paid ? Number(paid.id) : null })
    .catch(err => logger.error('E-mail de assinatura cancelada não enfileirado', { userId, message: err.message }))
  return { endsAt: paid ? new Date(paid.ends_at).toISOString() : null }
}

/**
 * Exclusão da conta: toda assinatura viva para no Mercado Pago antes, senão as
 * cobranças seguiriam sem conta para receber o Pro. Checkouts do mensal que
 * não terminaram também são cancelados (esses, sem segurar a exclusão).
 * O Mercado Pago não respondeu para uma viva: a conta não é excluída.
 */
export async function stopForAccountDeletion(userId) {
  const charging = (await live(userId)).map(row => row.preapproval_id)
  const unfinished = (await db.query(s.UNFINISHED, [userId])).rows.map(row => row.preapproval_id)
  if (!charging.length && !unfinished.length) return
  if (!mercadoPago.isConfigured()) {
    logger.warn('Conta excluída sem cancelar o mensal no Mercado Pago: MP_ACCESS_TOKEN não definido', { userId })
    return
  }

  for (const preapprovalId of charging) {
    try {
      await cancelAtProvider(preapprovalId)
    } catch (err) {
      logger.error('Falha ao cancelar o mensal na exclusão da conta', { userId, preapprovalId, message: err.message })
      throw httpError('Não foi possível cancelar sua assinatura mensal agora, então a conta não foi excluída. Tente de novo em instantes.', STATUS.BAD_GATEWAY, 'SUBSCRIPTION_CANCEL_FAILED')
    }
  }
  for (const preapprovalId of unfinished) {
    await cancelAtProvider(preapprovalId)
      .catch(err => logger.warn('Checkout aberto do mensal não cancelado na exclusão da conta', { userId, preapprovalId, message: err.message }))
  }
  logger.info('Mensal cancelado no Mercado Pago antes da exclusão da conta', { userId, preapprovals: charging.length + unfinished.length })
}

/**
 * Assinatura mensal ativa no Mercado Pago: cancela lá antes de tirar o Pro
 * aqui, senão a cobrança do mês seguinte continuaria. Usado pelo Admin
 * (revogar, reembolsar) e pela desistência. → true se cancelou agora.
 */
export async function stopRenewal(entitlement) {
  if (entitlement.kind !== 'monthly' || entitlement.source !== 'mercadopago' || !entitlement.auto_renew || !entitlement.external_id) return false
  if (!mercadoPago.isConfigured()) {
    logger.warn('Mensal revogado sem cancelar no Mercado Pago: MP_ACCESS_TOKEN não definido', { entitlementId: entitlement.id })
    return false
  }
  try {
    return await cancelAtProvider(entitlement.external_id)
  } catch (err) {
    logger.error('Falha ao cancelar a assinatura no Mercado Pago', { entitlementId: entitlement.id, message: err.message })
    throw httpError('Não foi possível cancelar a assinatura agora. Tente de novo em instantes.', STATUS.BAD_GATEWAY, 'SUBSCRIPTION_STOP_FAILED')
  }
}

/**
 * Antes de abrir outra assinatura: a pessoa pode ter acabado de autorizar a
 * anterior sem o aviso ter chegado. Confere o último checkout na API, para não
 * encerrar uma já paga nem deixar duas cobrando.
 * → id do preapproval abandonado (nunca autorizado), para cancelar; ou null
 */
export async function abandonedCheckout(userId, { processPayment }) {
  const last = (await db.query(s.UNFINISHED, [userId])).rows[0]
  if (!last) return null
  try {
    const { status } = await syncPreapproval(last.preapproval_id, { processPayment })
    return status === 'pending' ? last.preapproval_id : null
  } catch (err) {
    logger.warn('Checkout aberto do mensal não conferido', { userId, preapprovalId: last.preapproval_id, message: err.message })
    return null
  }
}

/**
 * Dentro da transação da compra: recusa se já há uma assinatura valendo.
 * → ids das vivas que venceram sem pagar, para encerrar antes de criar a nova
 */
export async function assertCanSubscribe(userId, client) {
  const rows = await live(userId, client)
  if (rows.some(row => blocksNewSubscription(row))) {
    throw httpError('Você já tem uma assinatura mensal ativa.', STATUS.CONFLICT, 'SUBSCRIPTION_ACTIVE')
  }
  return rows.map(row => row.preapproval_id)
}

/** Conta → histórico de cobranças */
export async function history(userId) {
  const { rows } = await db.query(s.HISTORY, [userId])
  const iso = date => (date ? new Date(date).toISOString() : null)
  return rows.map(row => ({
    id: Number(row.id),
    offer: row.offer_code,
    method: row.method,
    amountCents: row.amount_cents,
    currency: row.currency,
    status: row.status,
    paidAt: iso(row.paid_at),
    refundedAt: iso(row.refunded_at),
    createdAt: iso(row.created_at),
    // Até quando dá para desistir desta compra (pacote 36b), ou null
    withdrawableUntil: iso(withdrawableUntil(row))
  }))
}
