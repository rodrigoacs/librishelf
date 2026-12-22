import { describe, expect, it } from 'vitest'
import { rootRedirect, rootView } from './rootRoute.js'

const user = (extra = {}) => ({ id: 1, emailVerified: true, onboarding: { status: 'done' }, ...extra })

describe('rota / (landing ou Início)', () => {
  it('sem sessão mostra a landing, sem redirecionar para o login', () => {
    expect(rootView(null)).toBe('landing')
    expect(rootView(undefined)).toBe('landing')
    expect(rootRedirect(null)).toBe(true)
  })

  it('no app, sem sessão vai ao login (a landing é divulgação do site)', () => {
    expect(rootRedirect(null, { app: true })).toEqual({ name: 'login' })
    expect(rootRedirect(user(), { app: true })).toBe(true)
  })

  it('com sessão fica no Início, no mesmo endereço', () => {
    expect(rootView(user())).toBe('home')
    expect(rootRedirect(user())).toBe(true)
    // E-mail ainda não confirmado: Início com o aviso, como antes
    expect(rootView(user({ emailVerified: false, onboarding: { status: 'pending' } }))).toBe('home')
  })

  it('conta nova com o e-mail confirmado vai aos primeiros passos', () => {
    const fresh = user({ onboarding: { status: 'pending' } })
    expect(rootView(fresh)).toBe('onboarding')
    expect(rootRedirect(fresh)).toEqual({ name: 'onboarding' })
  })
})
