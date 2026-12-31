import { GRACE_DAYS, addMonth, paidEnd, renewsAt, subscriptionState, blocksNewSubscription } from '../../services/subscriptionRules.js'

const DAY = 24 * 60 * 60 * 1000
const NOW = Date.parse('2027-01-15T12:00:00Z')
const at = days => new Date(NOW + days * DAY)
const mensal = extra => ({ kind: 'monthly', source: 'mercadopago', auto_renew: true, entitlement_id: 1, status: 'active', starts_at: at(-20), ends_at: at(10), ...extra })

describe('datas do mensal', () => {
  test('um mês depois, sem pular fevereiro', () => {
    expect(addMonth('2027-01-31T12:00:00Z').toISOString()).toBe('2027-02-28T12:00:00.000Z')
    expect(addMonth('2026-12-31T17:41:52Z').toISOString()).toBe('2027-01-31T17:41:52.000Z')
  })

  test('a folga só sai do mensal do Mercado Pago que renova', () => {
    expect(paidEnd(mensal())).toEqual(at(10 - GRACE_DAYS))
    expect(paidEnd(mensal({ auto_renew: false }))).toEqual(at(10))
    expect(paidEnd(mensal({ source: 'apple' }))).toEqual(at(10))
    expect(paidEnd(mensal({ kind: 'annual' }))).toEqual(at(10))
    expect(paidEnd(mensal({ ends_at: null }))).toBeNull()
  })

  test('próxima cobrança: só de quem renova', () => {
    expect(renewsAt(mensal())).toEqual(at(10 - GRACE_DAYS))
    expect(renewsAt(mensal({ source: 'apple' }))).toEqual(at(10))
    expect(renewsAt(mensal({ auto_renew: false }))).toBeNull()
  })
})

describe('estado da assinatura viva', () => {
  const state = extra => subscriptionState(mensal(extra), NOW).status

  test('em dia, em atraso, agendada e à espera da primeira cobrança', () => {
    expect(state()).toBe('active')
    // Dentro da folga: o Pro ainda vale, mas a cobrança do mês não veio
    expect(state({ ends_at: at(1) })).toBe('overdue')
    expect(state({ ends_at: at(-1), status: 'expired' })).toBe('overdue')
    expect(state({ starts_at: at(30), ends_at: at(30 + GRACE_DAYS) })).toBe('scheduled')
    expect(subscriptionState({ entitlement_id: null }, NOW)).toEqual({ status: 'processing', nextChargeAt: null })
  })

  test('agendada: a primeira cobrança é no dia em que começa', () => {
    const row = mensal({ starts_at: at(30), ends_at: at(30 + GRACE_DAYS) })
    expect(subscriptionState(row, NOW).nextChargeAt).toBe(at(30).toISOString())
  })

  test('só a que venceu sem pagar deixa assinar de novo', () => {
    expect(blocksNewSubscription(mensal(), NOW)).toBe(true)
    expect(blocksNewSubscription(mensal({ ends_at: at(1) }), NOW)).toBe(true)
    expect(blocksNewSubscription({ entitlement_id: null }, NOW)).toBe(true)
    expect(blocksNewSubscription(mensal({ ends_at: at(-1), status: 'expired' }), NOW)).toBe(false)
    expect(blocksNewSubscription(mensal({ status: 'refunded' }), NOW)).toBe(false)
  })
})
