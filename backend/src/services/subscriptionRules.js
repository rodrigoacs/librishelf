/**
 * Regras do mensal (assinatura no Mercado Pago), sem banco nem API.
 *
 * Folga: cada cobrança aprovada dá um mês + GRACE_DAYS, para a próxima
 * cobrança não derrubar o Pro no meio do caminho (o Mercado Pago tenta de novo
 * por até 10 dias). O fim gravado (ends_at) inclui a folga enquanto a
 * assinatura renova; a data que a pessoa vê, e a que conta para uma compra
 * nova, é a do período pago.
 */
export const GRACE_DAYS = Number(process.env.SUBSCRIPTION_GRACE_DAYS ?? 3)
const DAY_MS = 24 * 60 * 60 * 1000
export const GRACE_MS = GRACE_DAYS * DAY_MS

export function addMonth(date) {
  const next = new Date(date)
  const day = next.getUTCDate()
  next.setUTCMonth(next.getUTCMonth() + 1)
  // 31/jan + 1 mês = 28/fev, não 3/mar
  if (next.getUTCDate() < day) next.setUTCDate(0)
  return next
}

/** Fim do período pago: sem a folga, se a assinatura do Mercado Pago ainda renova. → Date | null */
export function paidEnd({ ends_at: endsAt, auto_renew: autoRenew, source, kind }) {
  if (!endsAt) return null
  const hasGrace = autoRenew && kind === 'monthly' && source === 'mercadopago'
  return new Date(new Date(endsAt).getTime() - (hasGrace ? GRACE_MS : 0))
}

/** Dia da próxima cobrança, ou null se não renova sozinho. → Date | null */
export function renewsAt(entitlement) {
  return entitlement.auto_renew ? paidEnd(entitlement) : null
}

/**
 * Assinatura que ainda pode cobrar (linha de LIVE) → { status, nextChargeAt }:
 *   processing  autorizada, esperando a primeira cobrança
 *   scheduled   começa quando o Pro já pago acabar
 *   active      em dia
 *   overdue     a cobrança do mês ainda não foi aprovada
 */
export function subscriptionState(row, now = Date.now()) {
  if (!row.entitlement_id) return { status: 'processing', nextChargeAt: null }
  const next = paidEnd({ ...row, auto_renew: true, kind: 'monthly', source: 'mercadopago' })
  const status = new Date(row.starts_at).getTime() > now ? 'scheduled' : next.getTime() > now ? 'active' : 'overdue'
  return { status, nextChargeAt: next.toISOString() }
}

/**
 * Já tem assinatura: não abre outra. A que venceu sem pagar não impede (é
 * encerrada antes de a nova nascer).
 */
export function blocksNewSubscription(row, now = Date.now()) {
  if (!row.entitlement_id) return true
  return row.status === 'active' && new Date(row.ends_at).getTime() > now
}
