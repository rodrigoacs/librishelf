import { sanitizeUtm, sanitizeUtmValue, UTM_MAX_LENGTH } from '../../utils/utm.js'

// Origem do cadastro (pacote 63): valor fora do padrão vira null, sem erro
describe('sanitizeUtmValue', () => {
  test('normaliza para minúsculas e tira os espaços das pontas', () => {
    expect(sanitizeUtmValue('Instagram')).toBe('instagram')
    expect(sanitizeUtmValue('  boost-DEZ26 ')).toBe('boost-dez26')
    expect(sanitizeUtmValue('post_1')).toBe('post_1')
  })

  test('só [a-z0-9_-]: espaço no meio, acento e símbolos são descartados', () => {
    for (const value of ['boost dez', 'promoção', 'a.b', 'x/y', '<script>', 'a%20b', 'ı']) {
      expect(sanitizeUtmValue(value)).toBeNull()
    }
  })

  test('até 100 caracteres', () => {
    expect(sanitizeUtmValue('a'.repeat(UTM_MAX_LENGTH))).toBe('a'.repeat(100))
    expect(sanitizeUtmValue('a'.repeat(UTM_MAX_LENGTH + 1))).toBeNull()
  })

  test('vazio e outros tipos viram null', () => {
    for (const value of ['', '   ', null, undefined, 42, true, ['instagram'], { a: 1 }]) {
      expect(sanitizeUtmValue(value)).toBeNull()
    }
  })
})

describe('sanitizeUtm', () => {
  test('sempre as cinco chaves, cada uma validada sozinha', () => {
    expect(sanitizeUtm({ source: 'Instagram', medium: 'paid', campaign: 'boost dez', extra: 'x' })).toEqual({
      source: 'instagram', medium: 'paid', campaign: null, content: null, term: null
    })
  })

  test('ausente ou malformado: tudo null', () => {
    const empty = { source: null, medium: null, campaign: null, content: null, term: null }
    for (const raw of [undefined, null, 'instagram', 7, ['instagram']]) expect(sanitizeUtm(raw)).toEqual(empty)
  })
})
