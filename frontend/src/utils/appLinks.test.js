import { describe, expect, it } from 'vitest'
import { inAppPath } from './appLinks.js'
import { keepsOffline } from './offlineRules.js'

describe('inAppPath', () => {
  it('leva o caminho, a busca e a âncora', () => {
    expect(inAppPath('https://librishelf.com/verify-email?token=a%2Bb#x', 'librishelf.com')).toBe('/verify-email?token=a%2Bb#x')
  })

  it.each(['https://librishelf.com.golpe.com/u/a', 'http://librishelf.com/u/a', 'javascript:alert(1)', 'nada'])('recusa %s', url => {
    expect(inAppPath(url, 'librishelf.com')).toBeNull()
  })
})

describe('keepsOffline', () => {
  it('guarda a biblioteca, nunca a conta', () => {
    expect(keepsOffline('/library?page=1')).toBe(true)
    expect(keepsOffline('/library/covers/random?n=9')).toBe(false)
    expect(keepsOffline('/auth/me')).toBe(false)
  })
})
