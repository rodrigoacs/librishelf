import { describe, expect, it } from 'vitest'
import { dateTag, daysSince, formatDay, formatLongDate, fromApiDate, localDate, monthNames, toApiDate } from './dates.js'

describe('fromApiDate', () => {
  it('lê o dia que veio da API, sem cair na véspera no fuso de Brasília', () => {
    expect(new Date('2026-03-01').getDate()).toBe(28) // o bug que a função evita
    const d = fromApiDate('2026-03-01')
    expect([d.getFullYear(), d.getMonth(), d.getDate()]).toEqual([2026, 2, 1])
    expect(fromApiDate('2026-03-01T00:00:00.000Z').getDate()).toBe(1)
  })

  it('vazio ou inválido → null', () => {
    expect(fromApiDate(null)).toBeNull()
    expect(fromApiDate('')).toBeNull()
    expect(fromApiDate('ontem')).toBeNull()
  })
})

describe('daysSince', () => {
  it('conta dias inteiros, a qualquer hora do dia', () => {
    expect(daysSince('2026-12-08', new Date(2026, 11, 23, 0, 5))).toBe(15)
    expect(daysSince('2026-12-08', new Date(2026, 11, 23, 23, 55))).toBe(15)
    expect(daysSince('2026-12-23', new Date(2026, 11, 23, 12))).toBe(0)
    expect(daysSince('2027-01-02', new Date(2026, 11, 23, 12))).toBe(-10)
  })
})

describe('formatDay', () => {
  it('o ano só quando não é o atual', () => {
    const now = new Date(2026, 11, 23)
    expect(formatDay('2026-11-08', 'pt-BR', now)).toBe('8 de novembro')
    expect(formatDay('2025-11-08', 'pt-BR', now)).toBe('8 de novembro de 2025')
    expect(formatDay('', 'pt-BR', now)).toBe('')
  })
})

describe('toApiDate', () => {
  it('data local → YYYY-MM-DD sem passar por UTC', () => {
    expect(toApiDate(new Date(2026, 11, 31, 23, 30))).toBe('2026-12-31')
    expect(toApiDate(new Date(2026, 0, 5))).toBe('2026-01-05')
  })

  it('ida e volta com fromApiDate', () => {
    expect(toApiDate(fromApiDate('2024-02-29'))).toBe('2024-02-29')
  })

  it('vazio ou inválido → null', () => {
    expect(toApiDate(null)).toBeNull()
    expect(toApiDate('nada')).toBeNull()
  })
})

describe('localDate', () => {
  it('monta a data local do dia, sem fuso', () => {
    const d = localDate('2024-03-09')
    expect([d.getFullYear(), d.getMonth(), d.getDate(), d.getHours()]).toEqual([2024, 2, 9, 0])
  })

  it('vazio vira null', () => {
    expect(localDate('')).toBeNull()
    expect(localDate(null)).toBeNull()
  })
})

describe('dateTag', () => {
  it('inglês → en-US; o resto → pt-BR', () => {
    expect(dateTag('en')).toBe('en-US')
    expect(dateTag('pt')).toBe('pt-BR')
    expect(dateTag(undefined)).toBe('pt-BR')
  })
})

describe('monthNames', () => {
  it('doze meses, curtos sem o ponto', () => {
    expect(monthNames('pt-BR')).toHaveLength(12)
    expect(monthNames('pt-BR')[0]).toBe('janeiro')
    expect(monthNames('pt-BR', 'short')[1]).toBe('fev')
    expect(monthNames('en-US', 'short')[11]).toBe('Dec')
    expect(monthNames('pt-BR', 'narrow')[0]).toBe('J')
  })
})

describe('formatLongDate', () => {
  it('data por extenso, sem cair na véspera com AAAA-MM-DD', () => {
    expect(formatLongDate('2026-11-09', 'pt-BR')).toBe('9 de novembro de 2026')
    expect(formatLongDate(new Date(2026, 10, 9), 'en-US')).toBe('November 9, 2026')
  })

  it('vazia ou inválida → texto vazio', () => {
    expect(formatLongDate(null, 'pt-BR')).toBe('')
    expect(formatLongDate('ontem', 'pt-BR')).toBe('')
  })
})

describe('toApiDate e localDate', () => {
  it('ida e volta no dia local', () => {
    expect(toApiDate(localDate('2026-03-09'))).toBe('2026-03-09')
  })
})
