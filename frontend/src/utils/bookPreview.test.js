import { describe, expect, it } from 'vitest'
import { isFullPreview } from './bookPreview.js'

describe('livro aberto com os dados do card', () => {
  it('o item da lista do dono basta', () => {
    expect(isFullPreview({ book_id: 1, title: 'Duna', author_names: ['Frank Herbert'], isbn: null, read_count: 0 })).toBe(true)
  })

  it('recomendação, só título e nada: espera a API', () => {
    expect(isFullPreview({ book_id: 1, title: 'Duna', authors: 'Frank Herbert', cover_version: 2 })).toBe(false)
    expect(isFullPreview(null)).toBe(false)
    expect(isFullPreview(undefined)).toBe(false)
  })
})
