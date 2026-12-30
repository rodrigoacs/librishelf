import { refToUtm, sanitizeUtm, sanitizeUtmValue, REF_OTHER, UTM_MAX_LENGTH } from '../../utils/utm.js'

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

// Atalho ?ref= da landing: lista permitida → source + medium; fora dela, 'outro'
describe('ref', () => {
  test('valor da lista vira source e medium', () => {
    expect(refToUtm('ig-bio')).toEqual({ source: 'instagram', medium: 'bio' })
    expect(refToUtm('leitor-convite')).toEqual({ source: 'leitor', medium: 'convite' })
    expect(refToUtm(' IG-Anuncio ')).toEqual({ source: 'instagram', medium: 'anuncio' })
  })

  test('fora da lista vira outro, sem gravar o valor', () => {
    for (const ref of ['ig-qualquer', 'promo dez', '<script>', 'a'.repeat(300)]) expect(refToUtm(ref)).toEqual(REF_OTHER)
  })

  test('sem ref: null', () => {
    for (const ref of [undefined, null, '', '  ', 7, ['ig-bio']]) expect(refToUtm(ref)).toBeNull()
  })

  test('sanitizeUtm usa o ref só quando não há utm_source', () => {
    expect(sanitizeUtm({ ref: 'ig-stories', campaign: 'natal' })).toEqual({
      source: 'instagram', medium: 'stories', campaign: 'natal', content: null, term: null
    })
    expect(sanitizeUtm({ ref: 'ig-stories', source: 'newsletter', medium: 'email' })).toEqual({
      source: 'newsletter', medium: 'email', campaign: null, content: null, term: null
    })
    expect(sanitizeUtm({ ref: 'xyz' })).toEqual({ source: 'outro', medium: null, campaign: null, content: null, term: null })
  })
})
