import { describe, expect, it } from 'vitest'
import { timeAgo } from './relativeTime.js'

const now = new Date('2026-11-30T15:00:00')
const ago = seconds => new Date(now.getTime() - seconds * 1000)

describe('tempo relativo do feed', () => {
  it('minutos, horas e dias em português', () => {
    expect(timeAgo(ago(5 * 60), { locale: 'pt-BR', now })).toBe('há 5 minutos')
    expect(timeAgo(ago(2 * 3600), { locale: 'pt-BR', now })).toBe('há 2 horas')
    expect(timeAgo(ago(86400), { locale: 'pt-BR', now })).toBe('ontem')
    expect(timeAgo(ago(3 * 86400), { locale: 'pt-BR', now })).toBe('há 3 dias')
  })

  it('agora há pouco e em inglês', () => {
    expect(timeAgo(ago(20), { locale: 'pt-BR', now })).toBe('agora')
    expect(timeAgo(ago(2 * 3600), { locale: 'en', now })).toBe('2 hours ago')
  })

  it('a partir de 7 dias, a data; data inválida, nada', () => {
    expect(timeAgo(ago(10 * 86400), { locale: 'pt-BR', now })).toBe('20 de nov.')
    expect(timeAgo('não é data', { locale: 'pt-BR', now })).toBe('')
  })
})
