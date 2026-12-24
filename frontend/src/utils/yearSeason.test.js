import { describe, expect, it } from 'vitest'
import { seasonYear } from './yearSeason.js'

describe('seasonYear', () => {
  it('dezembro destaca o ano corrente; janeiro, o que acabou', () => {
    expect(seasonYear(new Date(2026, 11, 1))).toBe(2026)
    expect(seasonYear(new Date(2026, 11, 31, 23, 59))).toBe(2026)
    expect(seasonYear(new Date(2027, 0, 1))).toBe(2026)
    expect(seasonYear(new Date(2027, 0, 15, 23))).toBe(2026)
  })

  it('fora da época não destaca nada', () => {
    expect(seasonYear(new Date(2027, 0, 16))).toBeNull()
    expect(seasonYear(new Date(2026, 10, 30))).toBeNull()
  })
})
