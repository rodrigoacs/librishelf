import * as repo from '../repositories/entitlementRepository.js'
import * as subscriptionService from './subscriptionService.js'
import { renewsAt } from './subscriptionRules.js'
import { featureFlags, tierOf, FREE } from '../config/features.js'

const iso = date => (date ? new Date(date).toISOString() : null)

export function hasPro(userId, client) {
  return repo.hasPro(userId, client)
}

/** true se a pessoa pode usar o recurso agora (grátis, ou Pro ativo). */
export async function canUse(userId, feature, client) {
  if (tierOf(feature) === FREE) return true
  return repo.hasPro(userId, client)
}

/**
 * Plano para o /auth/me:
 * {
 *   pro,                         tem Pro agora
 *   current: { kind, source, startsAt, endsAt, lifetime, autoRenew, renewsAt, canceledAt } | null,
 *                                endsAt = até quando o Pro vale (com a folga do mensal);
 *                                renewsAt = dia da próxima cobrança, que é o que se mostra
 *   next: { kind, startsAt, endsAt } | null,
 *                                Pro já pago que começa quando o atual acabar
 *   subscription: { status, nextChargeAt } | null,
 *                                mensal do Mercado Pago que ainda cobra, mesmo sem dar Pro
 *                                agora (ver subscriptionRules.subscriptionState)
 *   endedAt,                     quando o último Pro acabou (só sem Pro ativo)
 *   features: { recurso: bool },
 *   trial: { available, usedAt }
 * }
 */
export async function planOf(userId) {
  const [entitlement, next, trial, subscription] = await Promise.all([
    repo.current(userId), repo.next(userId), repo.trialState(userId), subscriptionService.stateOf(userId)
  ])
  const pro = Boolean(entitlement)
  const endedAt = pro ? null : await repo.lastEnded(userId)

  return {
    pro,
    current: entitlement && {
      kind: entitlement.kind,
      source: entitlement.source,
      startsAt: iso(entitlement.starts_at),
      endsAt: iso(entitlement.ends_at),
      lifetime: entitlement.ends_at === null,
      autoRenew: entitlement.auto_renew,
      renewsAt: iso(renewsAt(entitlement)),
      canceledAt: iso(entitlement.canceled_at)
    },
    next: next && { kind: next.kind, startsAt: iso(next.starts_at), endsAt: iso(next.ends_at) },
    subscription,
    endedAt: iso(endedAt),
    features: featureFlags(pro),
    trial: {
      // Um teste por conta: nem marcado em users, nem entitlement de teste
      available: Boolean(trial) && !trial.usedAt && !trial.hasTrial,
      usedAt: iso(trial?.usedAt)
    }
  }
}

/** ['vanguarda', …] na ordem em que foram concedidos */
export async function badgesOf(userId) {
  return (await repo.badges(userId)).map(row => row.badge)
}
