import { describe, expect, it } from 'vitest'
import { activeDestination, activeTab, opensKeyboard } from './tabs.js'

function input(attrs = {}, tag = 'INPUT') {
  return {
    nodeType: 1,
    tagName: tag,
    isContentEditable: Boolean(attrs.editable),
    readOnly: Boolean(attrs.readOnly),
    disabled: Boolean(attrs.disabled),
    getAttribute: name => (name === 'type' ? attrs.type ?? null : null)
  }
}

describe('aba acesa', () => {
  it('telas com aba própria acendem a própria aba', () => {
    expect(activeTab('home')).toBe('home')
    expect(activeTab('library')).toBe('library')
    expect(activeTab('community')).toBe('community')
    expect(activeTab('dashboard')).toBe('dashboard')
  })

  it('subtelas da Biblioteca acendem a Biblioteca', () => {
    for (const name of ['lists', 'list', 'authors', 'publishers', 'tags', 'loans']) {
      expect(activeTab(name)).toBe('library')
    }
  })

  it('Retrospectiva e Conta abrem do Início', () => {
    expect(activeTab('year')).toBe('home')
    expect(activeTab('settings')).toBe('home')
  })

  it('telas fora das abas não acendem nenhuma', () => {
    for (const name of ['admin', 'import', 'pricing', 'not-found', undefined]) {
      expect(activeTab(name)).toBe(null)
    }
  })
})

describe('foco que abre o teclado', () => {
  it('campos de texto abrem', () => {
    expect(opensKeyboard(input())).toBe(true)
    expect(opensKeyboard(input({ type: 'search' }))).toBe(true)
    expect(opensKeyboard(input({ type: 'email' }))).toBe(true)
    expect(opensKeyboard(input({ type: 'number' }))).toBe(true)
    expect(opensKeyboard(input({}, 'TEXTAREA'))).toBe(true)
    expect(opensKeyboard({ ...input({}, 'DIV'), isContentEditable: true })).toBe(true)
  })

  it('interruptores, botões, arquivos e campos travados não abrem', () => {
    for (const type of ['checkbox', 'radio', 'button', 'submit', 'range', 'file']) {
      expect(opensKeyboard(input({ type }))).toBe(false)
    }
    expect(opensKeyboard(input({ readOnly: true }))).toBe(false)
    expect(opensKeyboard(input({ disabled: true }))).toBe(false)
    expect(opensKeyboard(input({}, 'BUTTON'))).toBe(false)
    expect(opensKeyboard(null)).toBe(false)
  })
})

describe('destino aceso no menu lateral', () => {
  const ids = ['home', 'library', 'community', 'dashboard', 'settings']

  it('a rota que está na lista acende ela mesma', () => {
    expect(activeDestination(ids, 'settings')).toBe('settings')
    expect(activeDestination(ids, 'dashboard')).toBe('dashboard')
  })

  it('subtelas acendem a aba dona', () => {
    expect(activeDestination(ids, 'list')).toBe('library')
    expect(activeDestination(ids, 'authors')).toBe('library')
    expect(activeDestination(ids, 'year')).toBe('home')
  })

  it('rota sem dono não acende nada', () => {
    expect(activeDestination(ids, 'pricing')).toBe(null)
    expect(activeDestination(['home'], 'community')).toBe(null)
  })
})
