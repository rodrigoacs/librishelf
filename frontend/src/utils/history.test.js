import { describe, expect, it } from 'vitest'
import { cameFromElsewhere } from './history.js'

describe('cameFromElsewhere', () => {
  it('outra tela conta, mesmo com o endereço começando igual', () => {
    expect(cameFromElsewhere('/community?tab=feed', '/u/ana')).toBe(true)
    expect(cameFromElsewhere('/u/ana/reviews/12', '/u/ana')).toBe(true)
  })

  it('a mesma tela com outra query, ou nada antes, não conta', () => {
    expect(cameFromElsewhere('/settings?section=plan', '/settings')).toBe(false)
    expect(cameFromElsewhere('/u/ana#resenhas', '/u/ana')).toBe(false)
    expect(cameFromElsewhere(null, '/u/ana')).toBe(false)
  })
})
