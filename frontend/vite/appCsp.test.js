import { describe, expect, it } from 'vitest'
import { appPolicy } from './appCsp.js'

describe('CSP do app', () => {
  it('libera só a API de fora, sem inline nem eval', () => {
    const policy = appPolicy('https://librishelf.com/api')
    expect(policy).toContain('connect-src \'self\' capacitor://localhost https://librishelf.com;')
    expect(policy).not.toMatch(/unsafe-inline|'unsafe-eval'/)
  })
})
