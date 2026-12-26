import jwt from 'jsonwebtoken'
import { envKey } from '../utils/keys.js'

/**
 * App Store Server API com fetch (sem SDK).
 *   token: https://developer.apple.com/documentation/appstoreserverapi/generating-json-web-tokens-for-api-requests
 *   GET /inApps/v1/subscriptions/{transactionId}
 *     https://developer.apple.com/documentation/appstoreserverapi/get-all-subscription-statuses
 *
 * As respostas trazem JWS assinados. Como vêm direto da Apple por TLS, basta
 * ler o conteúdo. O que chega de fora só serve para dizer qual id consultar aqui:
 * o id mandado pelo app e o da notificação (assinatura em appleSignature.js).
 */
export const BUNDLE_ID = 'com.librishelf.app'

/** Produto da App Store → plano. Os mesmos ids do frontend (services/native/purchases.js). */
export const PRODUCTS = Object.freeze({
  'com.librishelf.app.pro.monthly': 'monthly',
  'com.librishelf.app.pro.annual': 'annual'
})

const PRODUCTION = 'https://api.storekit.apple.com'
const SANDBOX = 'https://api.storekit-sandbox.apple.com'
const TIMEOUT_MS = 10_000

const env = name => process.env[name]?.trim() || ''

export const isConfigured = () => Boolean(env('APPLE_IAP_KEY') && env('APPLE_IAP_KEY_ID') && env('APPLE_IAP_ISSUER_ID'))

/** TestFlight e a revisão da Apple compram na sandbox mesmo com o app em produção. */
const sandboxAllowed = () => env('APPLE_SANDBOX') === 'true'

let fetchImpl = (...args) => fetch(...args)
export function setFetch(fn) { fetchImpl = fn || ((...args) => fetch(...args)) }

function authorization() {
  return `Bearer ${jwt.sign({ bid: BUNDLE_ID }, envKey('APPLE_IAP_KEY'), {
    algorithm: 'ES256', keyid: env('APPLE_IAP_KEY_ID'), issuer: env('APPLE_IAP_ISSUER_ID'), audience: 'appstoreconnect-v1', expiresIn: '5m'
  })}`
}

export const readJws = jws => (typeof jws === 'string' ? jwt.decode(jws) : null)

const lookup = (host, transactionId) => fetchImpl(`${host}/inApps/v1/subscriptions/${encodeURIComponent(transactionId)}`, {
  headers: { Authorization: authorization() },
  signal: AbortSignal.timeout(TIMEOUT_MS)
})

/**
 * Estado atual da assinatura → { transaction, renewal, status } ou null se a
 * Apple não a conhece (ou não é do Librishelf). Erro passageiro: lança.
 */
export async function getSubscription(transactionId) {
  let response = await lookup(PRODUCTION, transactionId)
  // Produção não conhece as compras da sandbox (404; 401 antes do primeiro lançamento)
  if ([401, 404].includes(response.status) && sandboxAllowed()) response = await lookup(SANDBOX, transactionId)
  if (response.status === 404 || response.status === 400) return null
  if (!response.ok) throw new Error(`App Store respondeu ${response.status}`)

  const body = await response.json()
  if (body.bundleId !== BUNDLE_ID) return null
  return (body.data ?? [])
    .flatMap(group => group.lastTransactions ?? [])
    .map(item => ({ status: item.status, transaction: readJws(item.signedTransactionInfo), renewal: readJws(item.signedRenewalInfo) }))
    .filter(item => PRODUCTS[item.transaction?.productId])
    .sort((a, b) => b.transaction.expiresDate - a.transaction.expiresDate)[0] ?? null
}
