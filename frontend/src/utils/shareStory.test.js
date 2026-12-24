import { describe, expect, it } from 'vitest'
import { quoteOf } from './shareStory.js'

describe('quoteOf', () => {
  it('texto curto vai inteiro, numa linha', () => {
    expect(quoteOf(' Gostei\n\nmuito. ')).toBe('Gostei muito.')
    expect(quoteOf(null)).toBe('')
  })

  it('texto longo termina numa palavra inteira, com um "…" só', () => {
    expect(quoteOf('Um livro lindo. Fim da frase', 18)).toBe('Um livro lindo…')
    expect(quoteOf('a'.repeat(50), 20)).toBe(`${'a'.repeat(10)}…`)
  })
})
