import { describe, expect, it } from 'vitest'
import { pagesLeft, readingPercent } from './readingProgress.js'

describe('readingPercent', () => {
  it('usa a porcentagem informada antes da calculada', () => {
    expect(readingPercent({ percent: 40, page: 10, total: 100 })).toBe(40)
  })

  it('calcula pelas páginas e não passa de 100', () => {
    expect(readingPercent({ percent: null, page: 148, total: 264 })).toBe(56)
    expect(readingPercent({ percent: null, page: 300, total: 264 })).toBe(100)
  })

  it('sem dados é null; na página 0 é 0', () => {
    expect(readingPercent({ percent: null, page: null, total: 264 })).toBeNull()
    expect(readingPercent({ percent: null, page: 12, total: null })).toBeNull()
    expect(readingPercent({ percent: 0, page: 0, total: 264 })).toBe(0)
  })
})

describe('pagesLeft', () => {
  it('conta o que falta, nunca negativo', () => {
    expect(pagesLeft({ page: 148, total: 264 })).toBe(116)
    expect(pagesLeft({ page: 300, total: 264 })).toBe(0)
    expect(pagesLeft({ page: null, total: 264 })).toBeNull()
    expect(pagesLeft({ page: 10, total: null })).toBeNull()
  })
})
