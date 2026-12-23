import { describe, expect, it } from 'vitest'
import { monthSummary } from './yearMonths.js'

const now = new Date(2026, 3, 10)

describe('monthSummary', () => {
  it('melhor mês e média só dos meses que já começaram no ano atual', () => {
    expect(monthSummary([1, 4, 2, 1, 0, 0, 0, 0, 0, 0, 0, 0], 2026, now)).toEqual({ total: 8, max: 4, best: 1, average: 2 })
    expect(monthSummary([12, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], 2025, now).average).toBe(1)
  })

  it('empate ou nenhuma leitura não tem melhor mês', () => {
    expect(monthSummary([2, 2, 0], 2025, now).best).toBeNull()
    expect(monthSummary([], 2025, now)).toMatchObject({ total: 0, max: 0, best: null })
  })
})
