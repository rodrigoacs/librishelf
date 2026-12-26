import { describe, expect, it } from 'vitest'
import { MAX_COMMENT, commentLimit } from './commentLimit.js'

describe('commentLimit', () => {
  it('conta como o servidor: sem os espaços das pontas', () => {
    expect(commentLimit('  oi \n').length).toBe(2)
    expect(commentLimit(null)).toEqual({ length: 0, near: false, over: false })
  })

  it('avisa perto do limite e só passa depois dele', () => {
    expect(commentLimit('x'.repeat(MAX_COMMENT - 100)).near).toBe(false)
    expect(commentLimit('x'.repeat(MAX_COMMENT - 99))).toMatchObject({ near: true, over: false })
    expect(commentLimit('x'.repeat(MAX_COMMENT)).over).toBe(false)
    expect(commentLimit('x'.repeat(MAX_COMMENT + 1)).over).toBe(true)
  })
})
