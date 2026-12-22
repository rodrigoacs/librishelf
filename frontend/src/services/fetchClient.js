import { API_URL } from '../config/site.js'
import i18n from '../i18n.js'
import { markApiReachable, markApiUnreachable } from './network.js'
import { IS_APP } from '../config/app.js'
import { appHeaders, receiveSession } from './appSession.js'
import { updateRequired } from './appUpdate.js'
import { readResponse, saveResponse } from './offlineStore.js'
import { keepsOffline } from '../utils/offlineRules.js'

// Rotas de auth respondem 401 por credencial errada (login, senha atual
// incorreta), não por sessão expirada.
const AUTH_ENDPOINT_PREFIX = '/auth/'
const SESSION_ENDPOINT = '/auth/me'

let onSessionExpired = () => {}

/** O módulo de sessão registra aqui o que fazer quando a API responde 401. */
export function setSessionExpiredHandler(handler) {
  onSessionExpired = handler
}

let onProRequired = () => {}

/** O que fazer quando a API recusa com PRO_REQUIRED (o Pro acabou com a tela aberta). */
export function setProRequiredHandler(handler) {
  onProRequired = handler
}

export class ApiError extends Error {
  constructor(message, status, body) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.body = body
    this.code = body?.code ?? null
  }
}

/**
 * Mensagem no idioma da pessoa: a API manda um código estável (ISBN_TAKEN,
 * USERNAME_RESERVED...) e, às vezes, parâmetros ({ max: 200 }). Sem tradução
 * para o código, fica a mensagem que veio do servidor.
 */
export function translateApiError(code, params, fallback) {
  const { t, te } = i18n.global
  if (!code || !te(`errors.${code}`)) return fallback
  const values = { ...(params || {}) }
  if (values.field && te(`errors.fields.${values.field}`)) values.field = t(`errors.fields.${values.field}`)
  return t(`errors.${code}`, values)
}

async function parseError(response) {
  const text = await response.text()

  try {
    const json = JSON.parse(text)
    const raw = json.error || json.message || i18n.global.t('errors.UNKNOWN')
    return new ApiError(translateApiError(json.code, json.params, raw), response.status, json)
  } catch {
    const fallback = response.status >= 500 ? i18n.global.t('errors.INTERNAL_ERROR') : i18n.global.t('errors.UNKNOWN')
    return new ApiError(text && text.length < 200 && !text.startsWith('<') ? text : fallback, response.status, null)
  }
}

// Fora de /auth/ também há rotas que pedem a senha de novo (área
// administrativa): senha errada ali não é sessão expirada.
const PASSWORD_CODES = ['CURRENT_PASSWORD_WRONG', 'CURRENT_PASSWORD_REQUIRED']
async function isWrongPassword(response) {
  try {
    return PASSWORD_CODES.includes((await response.clone().json())?.code)
  } catch {
    return false
  }
}

/** Como a chamada se identifica: cookie no site, token no app (outra origem, sem cookie). */
export const requestAuth = () => ({ credentials: IS_APP ? 'omit' : 'include', headers: appHeaders() })

async function client(endpoint, { body, ...customConfig } = {}) {
  const config = {
    method: body ? 'POST' : 'GET',
    ...requestAuth(),
    ...customConfig,
    headers: {
      ...appHeaders(),
      'Content-Type': 'application/json',
      ...customConfig.headers
    }
  }

  if (body !== undefined) {
    if (body instanceof FormData) {
      delete config.headers['Content-Type']
      config.body = body
    } else {
      config.body = JSON.stringify(body)
    }
  }

  // No app não há service worker: a última resposta fica guardada aqui
  const offline = IS_APP && config.method === 'GET' && keepsOffline(endpoint)

  let response
  try {
    response = await fetch(`${API_URL}${endpoint}`, config)
  } catch (error) {
    // Cancelada de propósito: quem chamou trata. Senão é rede (sem internet, servidor fora).
    if (error.name === 'AbortError') throw error
    markApiUnreachable()
    const saved = offline ? await readResponse(endpoint) : undefined
    if (saved !== undefined) return saved
    throw new ApiError(i18n.global.t('errors.NETWORK'), 0, null)
  }

  // Resposta guardada pelo service worker (sem internet): modo leitura
  if (response.headers.get('X-Librishelf-Offline')) {
    markApiUnreachable()
    if (response.status === 503) throw new ApiError(i18n.global.t('errors.OFFLINE'), 0, null)
  } else {
    markApiReachable()
  }

  if (response.status === 401) {
    const isSessionCheck = endpoint === SESSION_ENDPOINT
    const isCredentialCheck = (endpoint.startsWith(AUTH_ENDPOINT_PREFIX) && !isSessionCheck) || await isWrongPassword(response)

    if (!isCredentialCheck) {
      onSessionExpired({ silent: isSessionCheck })
      throw new ApiError(i18n.global.t('errors.SESSION_EXPIRED'), 401, null)
    }
  }

  if (!response.ok) {
    const error = await parseError(response)
    if (error.code === 'PRO_REQUIRED') onProRequired(error)
    if (error.code === 'APP_UPDATE_REQUIRED') updateRequired.value = true
    throw error
  }

  if (response.status === 204) {
    return null
  }

  const data = await response.json()
  if (IS_APP && endpoint.startsWith(AUTH_ENDPOINT_PREFIX)) await receiveSession(data.session ?? { token: data.token })
  if (offline) saveResponse(endpoint, data)
  return data
}

export default {
  get: (endpoint, config) => client(endpoint, { ...config, method: 'GET' }),
  post: (endpoint, body, config) => client(endpoint, { ...config, body, method: 'POST' }),
  put: (endpoint, body, config) => client(endpoint, { ...config, body, method: 'PUT' }),
  patch: (endpoint, body, config) => client(endpoint, { ...config, body, method: 'PATCH' }),
  delete: (endpoint, body, config) => client(endpoint, { ...config, body, method: 'DELETE' })
}
