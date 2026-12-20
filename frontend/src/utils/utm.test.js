import { describe, expect, it } from 'vitest'
import { captureUtm, clearUtm, hasUtmParams, pickUtm, readUtm, saveFirstTouch, stripUtm, UTM_STORAGE_KEY, UTM_TTL_MS } from './utm.js'
import { memoryStorage } from './memoryStorage.js'

const NOW = Date.UTC(2026, 11, 12, 12)
const AD = { utm_source: 'instagram', utm_medium: 'paid', utm_campaign: 'boost-dez26' }
const blocked = { getItem: () => { throw new Error('bloqueado') }, setItem: () => { throw new Error('cheio') }, removeItem: () => { throw new Error('bloqueado') } }

describe('pickUtm e a URL', () => {
  it('pega os cinco utm_*, ignora vazios e o resto da query', () => {
    expect(pickUtm({ ...AD, utm_content: ' reels ', utm_term: '', book: '3' }))
      .toEqual({ source: 'instagram', medium: 'paid', campaign: 'boost-dez26', content: 'reels' })
    expect(pickUtm({ utm_source: ['instagram', 'x'] })).toEqual({ source: 'instagram' })
    expect(pickUtm({ book: '3' })).toBeNull()
    expect(pickUtm({ utm_source: null })).toBeNull()
  })

  it('tira só os utm_* da query', () => {
    expect(stripUtm({ ...AD, book: '3', utm_term: '' })).toEqual({ book: '3' })
    expect(hasUtmParams({ utm_term: '' })).toBe(true)
    expect(hasUtmParams({ utmx: '1', book: '3' })).toBe(false)
  })
})

describe('first-touch por 30 dias', () => {
  it('guarda e lê; uma segunda campanha não sobrescreve', () => {
    const storage = memoryStorage()
    expect(saveFirstTouch({ source: 'instagram' }, storage, NOW)).toBe(true)
    expect(saveFirstTouch({ source: 'newsletter' }, storage, NOW + 1000)).toBe(false)
    expect(readUtm(storage, NOW + 1000)).toEqual({ source: 'instagram' })
    expect(JSON.parse(storage.getItem(UTM_STORAGE_KEY)).expiresAt).toBe(NOW + UTM_TTL_MS)
  })

  it('vencida não vale e dá lugar à nova', () => {
    const storage = memoryStorage()
    saveFirstTouch({ source: 'instagram' }, storage, NOW)
    const later = NOW + UTM_TTL_MS
    expect(readUtm(storage, later)).toBeNull()
    expect(saveFirstTouch({ source: 'newsletter' }, storage, later)).toBe(true)
    expect(readUtm(storage, later)).toEqual({ source: 'newsletter' })
  })

  it('apaga depois do cadastro', () => {
    const storage = memoryStorage()
    saveFirstTouch({ source: 'instagram' }, storage, NOW)
    clearUtm(storage)
    expect(readUtm(storage, NOW)).toBeNull()
  })

  it('conteúdo estragado no storage é ignorado', () => {
    const storage = memoryStorage()
    for (const raw of ['{', 'null', '{"utm":{"source":"x"}}', '{"utm":"x","expiresAt":9e15}']) {
      storage.setItem(UTM_STORAGE_KEY, raw)
      expect(readUtm(storage, NOW)).toBeNull()
    }
  })

  it('storage bloqueado ou cheio nunca lança', () => {
    const throwing = () => { throw new Error('SecurityError') }
    for (const storage of [blocked, throwing]) {
      expect(saveFirstTouch({ source: 'instagram' }, storage, NOW)).toBe(false)
      expect(readUtm(storage, NOW)).toBeNull()
      expect(() => clearUtm(storage)).not.toThrow()
    }
  })
})

describe('captureUtm (router)', () => {
  it('guarda e devolve o mesmo destino sem os utm_*, substituindo a entrada do histórico', () => {
    const storage = memoryStorage()
    const to = { path: '/', query: { ...AD, ref: 'x' }, hash: '#topo' }
    expect(captureUtm(to, storage, NOW)).toEqual({ path: '/', query: { ref: 'x' }, hash: '#topo', replace: true })
    expect(readUtm(storage, NOW)).toEqual({ source: 'instagram', medium: 'paid', campaign: 'boost-dez26' })
  })

  it('sem utm_* segue a navegação (null); com storage bloqueado ainda limpa a URL', () => {
    expect(captureUtm({ path: '/books', query: { q: 'a' }, hash: '' }, memoryStorage(), NOW)).toBeNull()
    expect(captureUtm({ path: '/', query: AD, hash: '' }, blocked, NOW)).toEqual({ path: '/', query: {}, hash: '', replace: true })
  })
})

describe('?ref= da landing', () => {
  const landing = query => ({ path: '/', query, hash: '', meta: { acceptsRef: true } })

  it('na rota com acceptsRef guarda o ref junto e limpa a URL', () => {
    const storage = memoryStorage()
    expect(captureUtm(landing({ ref: 'ig-bio', q: '1' }), storage, NOW)).toEqual({ path: '/', query: { q: '1' }, hash: '', replace: true })
    expect(readUtm(storage, NOW)).toEqual({ ref: 'ig-bio' })
  })

  it('ref e utm_* juntos vão no mesmo registro; o primeiro link continua valendo', () => {
    const storage = memoryStorage()
    captureUtm(landing({ ref: 'ig-anuncio', utm_campaign: 'natal' }), storage, NOW)
    captureUtm(landing({ ref: 'ig-bio' }), storage, NOW + 1000)
    expect(readUtm(storage, NOW + 1000)).toEqual({ campaign: 'natal', ref: 'ig-anuncio' })
  })

  it('fora dessas rotas o ?ref= não é tocado (o retorno do pagamento usa ?ref=)', () => {
    const storage = memoryStorage()
    expect(captureUtm({ path: '/plan/return', query: { ref: 'abc-123' }, hash: '', meta: {} }, storage, NOW)).toBeNull()
    expect(readUtm(storage, NOW)).toBeNull()
  })

  it('storage bloqueado: a URL fica limpa mesmo assim', () => {
    expect(captureUtm(landing({ ref: 'ig-bio' }), blocked, NOW)).toEqual({ path: '/', query: {}, hash: '', replace: true })
  })
})
