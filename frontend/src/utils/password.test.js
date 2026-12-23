import { describe, expect, it } from 'vitest'
import { isWeakPassword, passwordRules } from './password.js'

const met = value => passwordRules(value).filter(rule => rule.met).map(rule => rule.key)

describe('senha', () => {
  it('mostra o que já foi cumprido enquanto a pessoa digita', () => {
    expect(met('')).toEqual([])
    expect(met('livros')).toEqual([])
    expect(met('livros26')).toEqual(['length', 'mix'])
    expect(met('livrosss')).toEqual(['length'])
    expect(met('a1')).toEqual(['mix'])
  })

  it('é fraca sem as duas regras ou acima do limite do bcrypt', () => {
    expect(isWeakPassword('livros26')).toBe(false)
    expect(isWeakPassword('livrosss')).toBe(true)
    expect(isWeakPassword(`a1${'é'.repeat(36)}`)).toBe(true)
  })
})
