import { db } from '../database/connection.js'
import { APPLE_QUERIES as q } from '../database/queries.js'
import { transaction as inTransaction } from '../repositories/proGrantRepository.js'
import * as appleStore from './appleStore.js'
import { verifyAppleJws } from './appleSignature.js'
import * as termsService from './termsService.js'
import * as subscriptionService from './subscriptionService.js'
import { httpError } from '../utils/httpError.js'
import STATUS from '../utils/statusCodes.js'
import logger from '../utils/logger.js'

/**
 * Pro comprado no iPhone. Mesma regra do Mercado Pago: quem decide é a
 * consulta à Apple; o app e a notificação só dizem qual assinatura conferir.
 *   compra:       start() → StoreKit → syncFromApp()
 *   notificação:  POST /webhooks/apple → webhook.process → sync()
 *   reconcile():  todo dia, renovação cujo aviso não chegou
 * Cancelar, trocar de plano e pedir reembolso são feitos na Apple.
 */

// https://developer.apple.com/documentation/appstoreserverapi/status
const SUBSCRIPTION = { ACTIVE: 1, GRACE: 4, REVOKED: 5 }

const unavailable = () => httpError('Pagamentos indisponíveis no momento.', STATUS.SERVICE_UNAVAILABLE, 'PAYMENTS_UNAVAILABLE')

/** Antes de abrir a compra → { accountToken }. Recusa quem já tem Pro por outro caminho. */
export async function start(userId) {
  if (!appleStore.isConfigured()) throw unavailable()
  await termsService.assertAccepted(userId)

  const { rows: [other] } = await db.query(q.OTHER_PRO, [userId])
  if (other && !other.ends_at) throw httpError('Você já tem o Pro vitalício.', STATUS.CONFLICT, 'ALREADY_LIFETIME')
  if (other) throw httpError('Seu Pro atual ainda está valendo. Quando ele acabar, dá para assinar por aqui.', STATUS.CONFLICT, 'PRO_STILL_ACTIVE')
  // Mensal do site em atraso ou à espera da cobrança: seriam duas cobrando
  if ((await subscriptionService.live(userId)).length) {
    throw httpError('Você já tem uma assinatura mensal ativa.', STATUS.CONFLICT, 'SUBSCRIPTION_ACTIVE')
  }

  const { rows: [user] } = await db.query(q.ACCOUNT_TOKEN, [userId])
  return { accountToken: user.apple_account_token }
}

/** Assinatura da Apple que ainda renova: o site não vende outra por cima. */
export async function isRenewing(userId, client = db) {
  return (await client.query(q.RENEWING, [userId])).rows.length > 0
}

export async function syncFromApp(userId, transactionId) {
  if (!appleStore.isConfigured()) throw unavailable()
  if (!/^\d{1,40}$/.test(String(transactionId ?? ''))) throw httpError('Compra não encontrada.', STATUS.NOT_FOUND, 'APPLE_PURCHASE_NOT_FOUND')
  let result
  try {
    result = await sync(String(transactionId), { claimedBy: userId })
  } catch (error) {
    if (error.status) throw error
    logger.error('Falha ao consultar a App Store', { userId, message: error.message })
    throw httpError('Não foi possível confirmar a compra agora. Tente de novo em instantes.', STATUS.BAD_GATEWAY, 'APPLE_UNAVAILABLE')
  }
  if (result.result === 'ignored') throw httpError('Compra não encontrada.', STATUS.NOT_FOUND, 'APPLE_PURCHASE_NOT_FOUND')
  return result
}

function readState({ status, transaction, renewal }) {
  if (status === SUBSCRIPTION.REVOKED || transaction.revocationDate) return { status: 'refunded', endsAt: transaction.expiresDate }
  if (status === SUBSCRIPTION.GRACE) return { status: 'active', endsAt: renewal?.gracePeriodExpiresDate ?? transaction.expiresDate }
  return { status: status === SUBSCRIPTION.ACTIVE ? 'active' : 'expired', endsAt: transaction.expiresDate }
}

/** Idempotente: a mesma assinatura conferida várias vezes dá no mesmo estado. */
export async function sync(transactionId, { claimedBy = null } = {}) {
  const subscription = await appleStore.getSubscription(transactionId)
  if (!subscription) return { result: 'ignored', reason: 'assinatura desconhecida' }

  const { transaction, renewal } = subscription
  const { status, endsAt } = readState(subscription)
  const kind = appleStore.PRODUCTS[transaction.productId]

  return inTransaction(async (client) => {
    const known = (await client.query(q.OWNER_LOCK, [transaction.originalTransactionId])).rows[0]?.user_id
    const buyer = transaction.appAccountToken
      ? (await client.query(q.USER_BY_TOKEN, [transaction.appAccountToken])).rows[0]?.id
      : null
    // Sem dono (a conta que comprou foi excluída): fica com quem restaurar no aparelho
    const userId = known ?? buyer ?? claimedBy
    if (!userId) return { result: 'ignored', reason: 'conta não encontrada' }
    if (claimedBy && userId !== claimedBy) {
      throw httpError('Esta assinatura está em outra conta do Librishelf.', STATUS.CONFLICT, 'APPLE_OTHER_ACCOUNT')
    }

    const { rows: [entitlement] } = await client.query(q.UPSERT_ENTITLEMENT, [
      userId, kind, new Date(transaction.purchaseDate), new Date(endsAt), status, renewal?.autoRenewStatus === 1, transaction.originalTransactionId
    ])
    // Compra de teste (TestFlight, revisão da Apple) não é receita
    if (transaction.environment === 'Production') {
      const revoked = transaction.revocationDate ? new Date(transaction.revocationDate) : null
      await client.query(q.UPSERT_PAYMENT, [
        userId, kind, transaction.transactionId, Math.round((transaction.price ?? 0) / 10), transaction.currency ?? 'BRL',
        revoked ? 'refunded' : 'approved', entitlement.id, new Date(transaction.purchaseDate), revoked,
        JSON.stringify({ productId: transaction.productId, storefront: transaction.storefront })
      ])
    }
    logger.info('Assinatura da App Store conferida', { userId, kind, status: entitlement.status })
    return { result: 'updated', status: entitlement.status, entitlementId: entitlement.id }
  })
}

/** Job apple.reconcile (diário). Uma falha não para as outras. */
export async function reconcile() {
  if (!appleStore.isConfigured()) return { skipped: 'chave da App Store não definida' }
  const summary = { checked: 0, failed: 0 }
  for (const { external_id: id } of (await db.query(q.RECONCILE)).rows) {
    summary.checked++
    await sync(id).catch((error) => {
      summary.failed++
      logger.warn('Reconciliação da App Store: item com erro', { id, message: error.message })
    })
  }
  return summary
}

/**
 * Notificação da App Store (versão 2) → { eventId, topic, resourceId, payload }.
 *   https://developer.apple.com/documentation/appstoreservernotifications/responsebodyv2
 * Só com a venda configurada e a assinatura da Apple. Mesmo assim, daqui só sai
 * o id: o estado da assinatura o worker consulta na Apple.
 */
export function readNotification(body) {
  const notification = appleStore.isConfigured() ? verifyAppleJws(body?.signedPayload) : null
  if (!notification) throw httpError('Assinatura inválida.', STATUS.UNAUTHORIZED, 'INVALID_SIGNATURE')
  if (!notification.notificationUUID || !notification.notificationType || (notification.data && notification.data.bundleId !== appleStore.BUNDLE_ID)) {
    throw httpError('Notificação inválida.', STATUS.BAD_REQUEST, 'WEBHOOK_INVALID')
  }
  const { notificationUUID, notificationType, subtype, data } = notification
  const id = appleStore.readJws(data?.signedTransactionInfo)?.originalTransactionId
  return {
    eventId: String(notificationUUID).slice(0, 200),
    topic: String(notificationType).slice(0, 100),
    resourceId: /^\d{1,40}$/.test(String(id)) ? String(id) : null,
    payload: { subtype: subtype ?? null, environment: data?.environment ?? null }
  }
}
