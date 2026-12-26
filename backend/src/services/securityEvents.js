import logger from '../utils/logger.js'
import { originTag } from '../utils/originTag.js'
import { record } from './errorReportService.js'

/**
 * Eventos de segurança: uma linha de log cada, com a conta (id) e a marca da
 * origem, nunca o que foi digitado (pode ser um e-mail ou a própria senha).
 *
 * Passou de `limit` em WINDOW_MS, vira um alerta em Admin → Erros, que entra no
 * resumo por e-mail: no máximo um por janela. A contagem fica na memória da
 * API, que é um processo só.
 */
const WINDOW_MS = 15 * 60 * 1000

const MESSAGES = Object.freeze({
  'login.failed': 'Login recusado',
  'password.failed': 'Senha atual recusada na Conta',
  'admin.failed': 'Senha recusada na área administrativa'
})

export const ALERTS = Object.freeze({
  'login.failed': { limit: 50, text: 'muitos logins recusados', location: 'POST /auth/login' },
  'password.failed': { limit: 20, text: 'muitas senhas recusadas na Conta', location: '/auth/me' },
  'admin.failed': { limit: 5, text: 'senha recusada várias vezes na área administrativa', location: 'POST /admin/unlock' }
})

const windows = new Map() // evento → { since, total, accounts, origins }

function windowOf(event, now) {
  const current = windows.get(event)
  if (current && now - current.since < WINDOW_MS) return current
  const fresh = { since: now, total: 0, accounts: new Set(), origins: new Set() }
  windows.set(event, fresh)
  return fresh
}

/** event: chave de MESSAGES; userId null = conta inexistente; ip só vira marca. */
export function securityEvent(event, { userId = null, ip = null } = {}, now = Date.now()) {
  const origin = originTag(ip)
  logger.warn(MESSAGES[event], { event, userId, origin })

  const seen = windowOf(event, now)
  seen.total++
  if (userId) seen.accounts.add(userId)
  if (origin) seen.origins.add(origin)

  const { limit, text, location } = ALERTS[event]
  if (seen.total !== limit) return
  // record() nunca lança
  void record({
    source: 'server',
    message: `Alerta de segurança: ${text} em 15 minutos`,
    location,
    detail: { total: seen.total, accounts: seen.accounts.size, origins: seen.origins.size }
  })
}

/** Só para testes. */
export function resetSecurityEvents() {
  windows.clear()
}
