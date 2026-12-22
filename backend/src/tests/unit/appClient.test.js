import { isOutdated, parseAppHeader } from '../../config/appClient.js'

describe('cabeçalho do app', () => {
  it('lê plataforma e versão', () => {
    expect(parseAppHeader('ios/1.2.10')).toEqual({ platform: 'ios', version: [1, 2, 10] })
  })

  it.each([undefined, '', 'web/1.0.0', 'ios/1.0', 'ios/1.0.0 x'])('recusa %p', value => {
    expect(parseAppHeader(value)).toBeNull()
  })
})

describe('versão mínima', () => {
  it('compara número a número, não como texto', () => {
    expect(isOutdated([1, 9, 0], '1.10.0')).toBe(true)
    expect(isOutdated([1, 10, 0], '1.9.0')).toBe(false)
    expect(isOutdated([2, 0, 0], '1.9.9')).toBe(false)
  })

  it('aceita a própria mínima, e todas quando não há mínima', () => {
    expect(isOutdated([1, 4, 0], '1.4.0')).toBe(false)
    expect(isOutdated([0, 0, 1], '')).toBe(false)
    expect(isOutdated([0, 0, 1], 'abc')).toBe(false)
  })
})
