import { describe, expect, it } from 'vitest'
import { normalizeThemeChoice, resolveTheme } from './theme.js'

describe('tema automático', () => {
  it('sem escolha salva (ou valor estranho) vale Automático', () => {
    expect(normalizeThemeChoice(null)).toBe('auto')
    expect(normalizeThemeChoice('roxo')).toBe('auto')
  })

  it('quem já tinha claro ou escuro salvo continua com a escolha', () => {
    expect(normalizeThemeChoice('light')).toBe('light')
    expect(normalizeThemeChoice('dark')).toBe('dark')
    expect(resolveTheme('light', true)).toBe('light')
    expect(resolveTheme('dark', false)).toBe('dark')
  })

  it('Automático segue o sistema', () => {
    expect(resolveTheme('auto', true)).toBe('dark')
    expect(resolveTheme('auto', false)).toBe('light')
  })
})
