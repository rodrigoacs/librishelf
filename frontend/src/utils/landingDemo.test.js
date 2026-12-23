import { describe, expect, it } from 'vitest'
import { cleanUsername, exampleLoan, USERNAME_MAX } from './landingDemo.js'

describe('exampleLoan', () => {
  const today = new Date(2026, 11, 23, 12)

  it('o primeiro está atrasado, com as datas contadas a partir de hoje', () => {
    const loan = exampleLoan(0, today)
    expect(loan.who).toBe('Ana')
    expect(loan.since.getDate()).toBe(2)
    expect(loan.until.getDate()).toBe(20)
    expect(loan.lateDays).toBe(3)
  })

  it('os seguintes estão no prazo e a lista dá a volta', () => {
    expect(exampleLoan(1, today).lateDays).toBe(0)
    expect(exampleLoan(2, today).until > today).toBe(true)
    expect(exampleLoan(3, today)).toEqual(exampleLoan(0, today))
  })
})

describe('cleanUsername', () => {
  it('tira espaços e símbolos e mantém acento, ponto, hífen e sublinhado', () => {
    expect(cleanUsername('José da Silva!')).toBe('JosédaSilva')
    expect(cleanUsername('ana.b-c_1')).toBe('ana.b-c_1')
    expect(cleanUsername('<b>/?')).toBe('b')
  })

  it('corta no limite do cadastro', () => {
    expect(cleanUsername('a'.repeat(80))).toHaveLength(USERNAME_MAX)
  })
})
