/**
 * O que dizer sobre o plano, a partir do user.plan (/auth/me). Funções puras:
 * devolvem a chave do texto e as datas em ISO; a tela traduz e formata.
 */

/** Dia em que o período já pago acaba (no mensal, sem os dias de folga). */
export const paidUntil = current => current?.renewsAt ?? current?.endsAt ?? null

/** Já comprou pelo site: há cobranças para mostrar, e talvez uma compra para desistir. */
export const hasPurchases = plan => plan?.current?.source === 'mercadopago' || Boolean(plan?.next || plan?.subscription)

/** Linha "Plano atual" em Conta → { key, dates, kind? } (chaves de settings.plan) */
export function planLine(plan, now = Date.now()) {
  const current = plan?.pro ? plan.current : null
  const subscription = plan?.subscription ?? null

  if (!current) {
    if (subscription?.status === 'overdue') return { key: 'overdueEnded', dates: { date: subscription.nextChargeAt } }
    if (subscription?.status === 'processing') return { key: 'processing', dates: {} }
    return { key: 'freeHelp', dates: {} }
  }
  if (current.lifetime) return { key: 'lifetime', dates: {} }

  const date = paidUntil(current)
  if (plan.next) return { key: 'untilThen', kind: plan.next.kind, dates: { date, end: plan.next.endsAt } }
  if (current.autoRenew) {
    return new Date(date).getTime() > now
      ? { key: 'renews', dates: { date } }
      : { key: 'overdue', dates: { date, end: current.endsAt } }
  }
  if (subscription?.status === 'scheduled') return { key: 'untilScheduled', dates: { date } }
  if (current.canceledAt) return { key: 'canceledUntil', dates: { date } }
  // Dado pelo Admin: diz que não há cobrança, para ninguém procurar onde cancelar
  return { key: current.source === 'grant' ? 'granted' : 'until', dates: { date } }
}

/**
 * Já assina o mensal: o botão da oferta não abre outra compra. A assinatura
 * que venceu sem pagar não conta (assinar de novo encerra a antiga).
 */
export function isSubscribed(plan) {
  const { subscription, current } = plan ?? {}
  if (!subscription) return Boolean(current?.kind === 'monthly' && current.autoRenew)
  return subscription.status !== 'overdue' || Boolean(current?.kind === 'monthly' && current.autoRenew)
}

/** Página de retorno: texto de uma compra (estado de /plan/checkout/:ref) → { key, dates } */
export function checkoutLine(checkout, now = Date.now()) {
  const { state, startsAt, endsAt, renewsAt, subscription } = checkout
  if (state === 'active') {
    if (renewsAt) return { key: 'planReturn.activeRenews', dates: { date: renewsAt } }
    if (!endsAt) return { key: 'planReturn.activeLifetime', dates: {} }
    if (new Date(startsAt).getTime() > now) return { key: 'planReturn.activeLater', dates: { date: startsAt, end: endsAt } }
    return { key: 'planReturn.activeUntil', dates: { date: endsAt } }
  }
  if (state === 'scheduled' && startsAt) return { key: 'planReturn.scheduledFrom', dates: { date: startsAt } }
  if (subscription && ['processing', 'rejected'].includes(state)) return { key: `planReturn.subscription.${state}`, dates: {} }
  return { key: `planReturn.states.${state}.body`, dates: {} }
}
