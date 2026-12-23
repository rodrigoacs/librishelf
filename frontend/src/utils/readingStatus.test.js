import { describe, expect, it } from 'vitest'
import { toggleStatus } from './readingStatus.js'

const TODAY = new Date(2026, 11, 23)

describe('toggleStatus', () => {
  it('"Lido" e "Lendo" sem data começam hoje; a data escolhida fica', () => {
    expect(toggleStatus({ status: 'want', date: null }, 'read', TODAY)).toEqual({ status: 'read', date: TODAY })
    const chosen = new Date(2026, 5, 1)
    expect(toggleStatus({ status: 'read', date: chosen }, 'reading', TODAY)).toEqual({ status: 'reading', date: chosen })
    expect(toggleStatus({ status: 'none', date: null }, 'want', TODAY)).toEqual({ status: 'want', date: null })
  })

  it('tocar no ativo tira o status', () => {
    expect(toggleStatus({ status: 'want', date: null }, 'want', TODAY)).toEqual({ status: 'none', date: null })
  })
})
