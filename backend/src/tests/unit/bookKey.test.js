import { bookKeyOf, parseBookKey } from '../../utils/bookKey.js'

describe('chave da página do livro', () => {
  it('vai e volta; o que não é obra nem ISBN-13 fica fora', () => {
    expect(parseBookKey('OL45804W')).toEqual({ work: '/works/OL45804W', isbn13: null })
    expect(parseBookKey('9788535914849')).toEqual({ work: null, isbn13: '9788535914849' })
    for (const key of ['OL1M', '123', '', undefined, "OL1W'--"]) expect(parseBookKey(key)).toBeNull()
    expect(bookKeyOf({ work: '/works/OL45804W', isbn13: '9788535914849' })).toBe('OL45804W')
    expect(bookKeyOf({ work: null, isbn13: '9788535914849' })).toBe('9788535914849')
    expect(bookKeyOf({ work: null, isbn13: null })).toBeNull()
  })
})
