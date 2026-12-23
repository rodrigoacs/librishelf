import { describe, expect, it } from 'vitest'
import { asIsbn, isPartialIsbn } from './isbn.js'

describe('asIsbn', () => {
  it('10 ou 13 dígitos, com ou sem hífens e espaços', () => {
    expect(asIsbn('978-85-359-1484-9')).toBe('9788535914849')
    expect(asIsbn(' 85 08 09999 0 ')).toBe('8508099990')
    expect(asIsbn('0-8044-2957-x')).toBe('080442957X')
  })

  it('título, autor e número curto não são ISBN', () => {
    for (const text of ['', null, '1984', 'Fahrenheit 451', '2001: uma odisseia no espaço', '97885']) expect(asIsbn(text)).toBeNull()
  })
})

describe('isPartialIsbn', () => {
  it('só a partir de 9 dígitos e enquanto não fecha', () => {
    expect(isPartialIsbn('978-85-359')).toBe(false)
    expect(isPartialIsbn('978-85-3591')).toBe(true)
    expect(isPartialIsbn('978-85-359-1484-9')).toBe(false)
    expect(isPartialIsbn('1984')).toBe(false)
  })
})
