import { describe, expect, it } from 'vitest'
import { stickyCtaVisible } from './stickyCta.js'

const below = { isIntersecting: false, top: 900 }
const above = { isIntersecting: false, top: -300 }
const inView = { isIntersecting: true, top: 200 }

describe('stickyCtaVisible', () => {
  it('escondida enquanto o botão do herói está na tela', () => {
    expect(stickyCtaVisible({ hero: inView, end: below })).toBe(false)
  })

  it('aparece depois que o herói sobe e antes do fim', () => {
    expect(stickyCtaVisible({ hero: above, end: below })).toBe(true)
  })

  it('some quando o fim da página aparece ou já passou', () => {
    expect(stickyCtaVisible({ hero: above, end: inView })).toBe(false)
    expect(stickyCtaVisible({ hero: above, end: above })).toBe(false)
  })

  it('sem medida ainda, fica escondida', () => {
    expect(stickyCtaVisible({ hero: null, end: below })).toBe(false)
  })
})
