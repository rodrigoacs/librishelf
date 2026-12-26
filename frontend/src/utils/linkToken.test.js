import { describe, expect, it } from 'vitest'
import { linkToken } from './linkToken.js'

const route = (hash, query = {}) => ({ hash, query })

describe('token dos links de e-mail', () => {
  it('vem depois do "#", que não chega ao servidor', () => {
    expect(linkToken(route('#token=abc_DEF-1'))).toBe('abc_DEF-1')
    expect(linkToken(route('#avatar=12.99.assinatura'), 'avatar')).toBe('12.99.assinatura')
  })

  it('e-mails já enviados: ainda vale na query', () => {
    expect(linkToken(route('', { token: 'antigo' }))).toBe('antigo')
  })

  it('sem token, repetido ou outro nome: vazio', () => {
    expect(linkToken(route(''))).toBe('')
    expect(linkToken(route('#settings-notifications'))).toBe('')
    expect(linkToken(route('', { token: ['a', 'b'] }))).toBe('')
    expect(linkToken(route('#token=abc'), 'avatar')).toBe('')
  })
})
