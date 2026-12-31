import { describe, expect, it } from 'vitest'
import { checkoutLine, hasPurchases, isSubscribed, paidUntil, planLine } from './planStatus.js'
import pt from '../locales/pt.json'

const NOW = Date.parse('2027-01-20T12:00:00Z')
const CHARGE = '2027-01-31T17:41:52.000Z'
const WITH_GRACE = '2027-02-03T17:41:52.000Z'
const monthly = { kind: 'monthly', source: 'mercadopago', autoRenew: true, renewsAt: CHARGE, endsAt: WITH_GRACE, canceledAt: null, lifetime: false }
const annual = { kind: 'annual', source: 'mercadopago', autoRenew: false, renewsAt: null, endsAt: CHARGE, canceledAt: null, lifetime: false }
const active = { status: 'active', nextChargeAt: CHARGE }

describe('planLine', () => {
  const line = (plan, now = NOW) => planLine({ pro: Boolean(plan.current), next: null, subscription: null, ...plan }, now)

  it('mensal: a data é a da cobrança, não a do fim da folga', () => {
    expect(line({ current: monthly, subscription: active })).toEqual({ key: 'renews', dates: { date: CHARGE } })
    expect(paidUntil(monthly)).toBe(CHARGE)
  })

  it('passou do dia da cobrança: em aberto, com o fim da folga', () => {
    expect(line({ current: monthly, subscription: active }, Date.parse('2027-02-01T12:00:00Z')))
      .toEqual({ key: 'overdue', dates: { date: CHARGE, end: WITH_GRACE } })
  })

  it('sem Pro: diz da cobrança recusada e da que ainda vem', () => {
    expect(line({ subscription: { status: 'overdue', nextChargeAt: CHARGE } })).toEqual({ key: 'overdueEnded', dates: { date: CHARGE } })
    expect(line({ subscription: { status: 'processing', nextChargeAt: null } }).key).toBe('processing')
    expect(line({}).key).toBe('freeHelp')
    expect(planLine(null).key).toBe('freeHelp')
  })

  it('outro Pro já pago na fila aparece com o nome e o fim', () => {
    const next = { kind: 'annual', startsAt: CHARGE, endsAt: '2028-01-31T17:41:52.000Z' }
    expect(line({ current: { ...monthly, autoRenew: false, renewsAt: null, endsAt: CHARGE }, next }))
      .toEqual({ key: 'untilThen', kind: 'annual', dates: { date: CHARGE, end: next.endsAt } })
  })

  it('mensal agendado, cancelado, vitalício e prazo simples', () => {
    expect(line({ current: annual, subscription: { status: 'scheduled', nextChargeAt: CHARGE } }).key).toBe('untilScheduled')
    expect(line({ current: { ...annual, canceledAt: CHARGE } }).key).toBe('canceledUntil')
    expect(line({ current: { ...annual, lifetime: true, endsAt: null } }).key).toBe('lifetime')
    expect(line({ current: annual }).key).toBe('until')
  })

  it('dado pelo Admin: diz que não há cobrança', () => {
    const granted = { ...monthly, source: 'grant', autoRenew: false, renewsAt: null, endsAt: CHARGE }
    expect(line({ current: granted })).toEqual({ key: 'granted', dates: { date: CHARGE } })
    // Teste grátis e App Store seguem com o prazo simples
    expect(line({ current: { ...granted, kind: 'trial', source: 'trial' } }).key).toBe('until')
    expect(line({ current: { ...granted, source: 'apple' } }).key).toBe('until')
  })

  it('toda chave existe nos textos', () => {
    for (const key of ['renews', 'overdue', 'overdueEnded', 'processing', 'freeHelp', 'untilThen', 'untilScheduled', 'canceledUntil', 'granted', 'lifetime', 'until']) {
      expect(pt.settings.plan[key], key).toBeTypeOf('string')
    }
  })
})

describe('hasPurchases', () => {
  it('compra pelo site: agora, na fila ou só a assinatura', () => {
    expect(hasPurchases({ current: monthly })).toBe(true)
    expect(hasPurchases({ current: null, subscription: { status: 'overdue' } })).toBe(true)
    expect(hasPurchases({ current: { ...annual, source: 'trial' }, next: annual })).toBe(true)
  })

  it('grátis, cortesia e App Store não têm cobrança aqui', () => {
    expect(hasPurchases(null)).toBe(false)
    expect(hasPurchases({ current: { ...monthly, source: 'grant' }, next: null, subscription: null })).toBe(false)
    expect(hasPurchases({ current: { ...monthly, source: 'apple' }, next: null, subscription: null })).toBe(false)
  })
})

describe('isSubscribed', () => {
  it('ativa, agendada e em processamento contam; vencida sem pagar, não', () => {
    expect(isSubscribed({ subscription: active, current: monthly })).toBe(true)
    expect(isSubscribed({ subscription: { status: 'scheduled' }, current: annual })).toBe(true)
    expect(isSubscribed({ subscription: { status: 'processing' }, current: null })).toBe(true)
    expect(isSubscribed({ subscription: { status: 'overdue' }, current: null })).toBe(false)
    // Na folga, o Mercado Pago ainda está cobrando
    expect(isSubscribed({ subscription: { status: 'overdue' }, current: monthly })).toBe(true)
  })

  it('cancelada ou concedida pela administração: dá para assinar', () => {
    expect(isSubscribed({ subscription: null, current: { ...monthly, autoRenew: false } })).toBe(false)
    expect(isSubscribed(null)).toBe(false)
  })
})

describe('checkoutLine', () => {
  it('usa o período da compra, não o do plano atual', () => {
    expect(checkoutLine({ state: 'active', startsAt: '2027-01-20T11:00:00Z', endsAt: WITH_GRACE, renewsAt: CHARGE }, NOW))
      .toEqual({ key: 'planReturn.activeRenews', dates: { date: CHARGE } })
    expect(checkoutLine({ state: 'active', startsAt: CHARGE, endsAt: '2028-01-31T17:41:52Z', renewsAt: null }, NOW).key).toBe('planReturn.activeLater')
    expect(checkoutLine({ state: 'active', startsAt: '2027-01-20T11:00:00Z', endsAt: CHARGE, renewsAt: null }, NOW).key).toBe('planReturn.activeUntil')
    expect(checkoutLine({ state: 'active', startsAt: '2027-01-20T11:00:00Z', endsAt: null, renewsAt: null }, NOW).key).toBe('planReturn.activeLifetime')
  })

  it('mensal: textos próprios (não aceita Pix, e a primeira cobrança pode vir depois)', () => {
    expect(checkoutLine({ state: 'scheduled', subscription: true, startsAt: CHARGE }, NOW)).toEqual({ key: 'planReturn.scheduledFrom', dates: { date: CHARGE } })
    expect(checkoutLine({ state: 'rejected', subscription: true }).key).toBe('planReturn.subscription.rejected')
    expect(checkoutLine({ state: 'rejected', subscription: false }).key).toBe('planReturn.states.rejected.body')
    expect(checkoutLine({ state: 'expired', subscription: true }).key).toBe('planReturn.states.expired.body')
  })
})
