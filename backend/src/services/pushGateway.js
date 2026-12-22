import http2 from 'node:http2'
import jwt from 'jsonwebtoken'

/**
 * Entrega dos avisos no celular, sem SDK:
 *   iPhone  → APNs, HTTP/2 com token ES256
 *     https://developer.apple.com/documentation/usernotifications/sending-notification-requests-to-apns
 *     https://developer.apple.com/documentation/usernotifications/establishing-a-token-based-connection-to-apns
 *   Android → FCM HTTP v1, com a conta de serviço do Firebase
 *     https://firebase.google.com/docs/cloud-messaging/send/v1-api
 *     https://developers.google.com/identity/protocols/oauth2/service-account#httprest
 *
 * deliver() → 'sent' | 'dead' (aparelho não existe mais) | 'retry' | 'failed'
 */
export const APP_ID = 'com.librishelf.app'
// O app cria este canal ao pedir permissão (services/native/push.js)
export const ANDROID_CHANNEL = 'avisos'

const TIMEOUT_MS = 10_000
const GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token'
const FCM_SCOPE = 'https://www.googleapis.com/auth/firebase.messaging'
// APNs: token novo no máximo a cada 20 min e no mínimo a cada 60
const APNS_TOKEN_MS = 40 * 60 * 1000

const env = name => process.env[name]?.trim() || ''
const pem = name => env(name).replaceAll('\\n', '\n')

const CONFIGURED = {
  ios: () => Boolean(env('APNS_KEY') && env('APNS_KEY_ID') && env('APNS_TEAM_ID')),
  android: () => Boolean(env('FCM_PROJECT_ID') && env('FCM_CLIENT_EMAIL') && env('FCM_PRIVATE_KEY'))
}

export const isConfigured = platform => CONFIGURED[platform]()
export const anyConfigured = () => Object.keys(CONFIGURED).some(isConfigured)

// iPhone

let apnsToken = null

function apnsAuthorization() {
  if (!apnsToken || Date.now() - apnsToken.at > APNS_TOKEN_MS) {
    const value = jwt.sign({}, pem('APNS_KEY'), { algorithm: 'ES256', keyid: env('APNS_KEY_ID'), issuer: env('APNS_TEAM_ID') })
    apnsToken = { value, at: Date.now() }
  }
  return `bearer ${apnsToken.value}`
}

export function apnsRequest(token, { title, body, path, collapseId }) {
  return {
    headers: {
      ':method': 'POST',
      ':path': `/3/device/${token}`,
      'apns-topic': APP_ID,
      'apns-push-type': 'alert',
      'apns-priority': '10',
      'apns-collapse-id': collapseId
    },
    body: { aps: { alert: { title, body }, sound: 'default' }, path }
  }
}

const DEAD_REASONS = ['BadDeviceToken', 'DeviceTokenNotForTopic', 'Unregistered', 'ExpiredToken']

export function apnsOutcome(status, reason) {
  if (status === 200) return 'sent'
  if (status === 410 || DEAD_REASONS.includes(reason)) return 'dead'
  return status === 429 || status >= 500 ? 'retry' : 'failed'
}

function sendApns(token, message) {
  const { headers, body } = apnsRequest(token, message)
  const host = env('APNS_SANDBOX') === 'true' ? 'https://api.sandbox.push.apple.com' : 'https://api.push.apple.com'
  return new Promise((resolve, reject) => {
    const session = http2.connect(host)
    const finish = (settle, value) => {
      session.destroy()
      settle(value)
    }
    session.on('error', error => finish(reject, error))
    const request = session.request({ ...headers, authorization: apnsAuthorization() })
    let status = 0
    let text = ''
    request.setTimeout(TIMEOUT_MS, () => finish(reject, new Error('APNs não respondeu')))
    request.setEncoding('utf8')
    request.on('response', response => { status = response[':status'] })
    request.on('data', chunk => { text += chunk })
    request.on('error', error => finish(reject, error))
    request.on('end', () => {
      const reason = text ? JSON.parse(text).reason : null
      finish(resolve, { outcome: apnsOutcome(status, reason), detail: reason ?? String(status) })
    })
    request.end(JSON.stringify(body))
  })
}

// Android

let googleToken = null

async function googleAccessToken() {
  if (googleToken && Date.now() < googleToken.until) return googleToken.value
  const assertion = jwt.sign({ scope: FCM_SCOPE }, pem('FCM_PRIVATE_KEY'), {
    algorithm: 'RS256', issuer: env('FCM_CLIENT_EMAIL'), audience: GOOGLE_TOKEN_URL, expiresIn: '1h'
  })
  const response = await fetch(GOOGLE_TOKEN_URL, {
    method: 'POST',
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion }),
    signal: AbortSignal.timeout(TIMEOUT_MS)
  })
  if (!response.ok) throw new Error(`Google recusou a conta de serviço (${response.status})`)
  const { access_token: value, expires_in: seconds } = await response.json()
  googleToken = { value, until: Date.now() + (seconds - 60) * 1000 }
  return value
}

export function fcmMessage(token, { title, body, path, collapseId }) {
  return {
    message: {
      token,
      notification: { title, body },
      data: { path },
      android: { priority: 'HIGH', notification: { channel_id: ANDROID_CHANNEL, tag: collapseId } }
    }
  }
}

export function fcmOutcome(status, errorCode) {
  if (status === 200) return 'sent'
  if (errorCode === 'UNREGISTERED' || errorCode === 'SENDER_ID_MISMATCH') return 'dead'
  return status === 429 || status >= 500 ? 'retry' : 'failed'
}

async function sendFcm(token, message) {
  const response = await fetch(`https://fcm.googleapis.com/v1/projects/${env('FCM_PROJECT_ID')}/messages:send`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${await googleAccessToken()}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(fcmMessage(token, message)),
    signal: AbortSignal.timeout(TIMEOUT_MS)
  })
  const error = response.ok ? null : (await response.json().catch(() => null))?.error
  const code = error?.details?.find(detail => detail.errorCode)?.errorCode ?? error?.status
  return { outcome: fcmOutcome(response.status, code), detail: code ?? String(response.status) }
}

const SENDERS = { ios: sendApns, android: sendFcm }

// Testes trocam a entrega de verdade por uma falsa
let senders = SENDERS
export function setSenders(fake) { senders = fake ?? SENDERS }

/** Sem rede conta como 'retry'. */
export async function deliver({ platform, token }, message) {
  try {
    return await senders[platform](token, message)
  } catch (error) {
    return { outcome: 'retry', detail: error.message }
  }
}
