import { describe, expect, it } from 'vitest'
import { annualSaving, isSoldOutInWindow, offersForSale, visibleOffers } from './offers.js'

const NOW = Date.UTC(2026, 11, 19)
const offer = (code, extra = {}) => ({ code, priceCents: 100, slotsTotal: null, slotsLeft: null, startsAt: null, endsAt: null, available: true, ...extra })

describe('ofertas do Pro', () => {
  const offers = [
    offer('annual'),
    offer('monthly'),
    offer('founder_lifetime', { slotsTotal: 50, slotsLeft: 0, available: false }),
    offer('founder_annual', { available: false, endsAt: '2026-01-01T00:00:00Z' })
  ]

  it('ordem da página de preços e esgotada na janela', () => {
    expect(visibleOffers(offers, { now: NOW }).map(o => o.code)).toEqual(['monthly', 'annual', 'founder_lifetime'])
    expect(isSoldOutInWindow(offers[2], NOW)).toBe(true)
    expect(isSoldOutInWindow(offers[3], NOW)).toBe(false)
  })

  it('fundador anual aparece para quem renova', () => {
    expect(visibleOffers(offers, { founderRenewal: true, now: NOW }).map(o => o.code)).toContain('founder_annual')
  })

  it('economia do anual: só quando existe e com as duas à venda', () => {
    const pair = (monthly, annual, extra = {}) => [offer('monthly', { priceCents: monthly }), offer('annual', { priceCents: annual, ...extra })]
    expect(annualSaving(pair(690, 4990))).toBe(3290)
    expect(annualSaving(pair(690, 8280))).toBe(0)
    expect(annualSaving(pair(690, 9990))).toBe(0)
    expect(annualSaving(pair(690, 4990, { available: false }))).toBe(0)
    expect(annualSaving(undefined)).toBe(0)
  })

  it('a landing só mostra o que está à venda', () => {
    expect(offersForSale(offers).map(o => o.code)).toEqual(['monthly', 'annual'])
    expect(offersForSale(undefined)).toEqual([])
  })
})
