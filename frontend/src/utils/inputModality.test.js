import { describe, it, expect } from 'vitest'
import { modalityFrom } from './inputModality.js'

describe('modalityFrom', () => {
  it('toque e caneta contam como toque; mouse como mouse', () => {
    expect(modalityFrom({ type: 'pointerdown', pointerType: 'touch' })).toBe('touch')
    expect(modalityFrom({ type: 'pointerdown', pointerType: 'pen' })).toBe('touch')
    expect(modalityFrom({ type: 'pointerdown', pointerType: 'mouse' })).toBe('mouse')
  })

  it('Tab e setas acendem o modo teclado', () => {
    expect(modalityFrom({ type: 'keydown', key: 'Tab' })).toBe('keyboard')
    expect(modalityFrom({ type: 'keydown', key: 'ArrowDown' })).toBe('keyboard')
  })

  it('digitar (teclado virtual) não muda nada', () => {
    expect(modalityFrom({ type: 'keydown', key: 'a' })).toBeNull()
    expect(modalityFrom({ type: 'keydown', key: 'Enter' })).toBeNull()
    expect(modalityFrom({ type: 'keydown', key: 'Unidentified' })).toBeNull()
  })
})
