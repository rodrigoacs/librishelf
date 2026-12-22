import { beforeEach, describe, expect, it } from 'vitest'
import { appHeaders, forgetSession, receiveSession, startAppSession, withMedia } from './appSession.js'

const saved = new Map()
const store = {
  get: async key => saved.get(key) ?? null,
  set: async (key, value) => { saved.set(key, value) },
  remove: async key => { saved.delete(key) }
}

describe('no site', () => {
  it('não manda cabeçalho nem muda a URL das imagens', async () => {
    await receiveSession({ token: 'x', mediaToken: 'y' })
    expect(appHeaders()).toEqual({})
    expect(withMedia('/api/uploads/1.avif')).toBe('/api/uploads/1.avif')
  })
})

describe('no app', () => {
  beforeEach(async () => {
    saved.clear()
    saved.set('session', 'guardado')
    await startAppSession({ platform: 'ios', version: '1.0.0', store })
  })

  it('abre com o token guardado no aparelho', () => {
    expect(appHeaders()).toEqual({ 'X-Librishelf-App': 'ios/1.0.0', Authorization: 'Bearer guardado' })
  })

  it('troca pelo token renovado e guarda', async () => {
    await receiveSession({ token: 'novo', mediaToken: 'm/1' })
    expect(appHeaders().Authorization).toBe('Bearer novo')
    expect(saved.get('session')).toBe('novo')
    expect(withMedia('/a.jpg?v=2')).toBe('/a.jpg?v=2&media=m%2F1')
    expect(withMedia('/a.jpg')).toBe('/a.jpg?media=m%2F1')
    expect(withMedia(null)).toBeNull()
  })

  it('ao sair, apaga tudo do aparelho', async () => {
    await receiveSession({ token: 'novo', mediaToken: 'm' })
    await forgetSession()
    expect(appHeaders()).toEqual({ 'X-Librishelf-App': 'ios/1.0.0' })
    expect(saved.size).toBe(0)
    expect(withMedia('/a.jpg')).toBe('/a.jpg')
  })
})
