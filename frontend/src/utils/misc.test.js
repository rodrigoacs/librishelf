import { describe, expect, it } from 'vitest'
import { isWeakPassword } from './password.js'
import { statusOf } from './readingStatus.js'
import { seriesText } from './series.js'
import { tagColorName, colorFor, colorsFor, TAG_COLOR_NAMES } from './tagColors.js'

describe('isWeakPassword (mesma regra do backend)', () => {
  it('8+ caracteres com letra e número', () => {
    expect(isWeakPassword('senha12345')).toBe(false)
    expect(isWeakPassword('curta1')).toBe(true)
    expect(isWeakPassword('somenteletras')).toBe(true)
    expect(isWeakPassword('1234567890')).toBe(true)
  })

  it('até 72 bytes (bcrypt), contando acentos como 2', () => {
    expect(isWeakPassword(`a1${'x'.repeat(70)}`)).toBe(false)
    expect(isWeakPassword(`a1${'é'.repeat(36)}`)).toBe(true) // 2 + 72 bytes
  })
})

describe('statusOf', () => {
  it('lendo vence lido (releitura); depois lido, quero ler, nenhum', () => {
    expect(statusOf({ reading_status: 'reading', read_date: '2025-01-01' })).toBe('reading')
    expect(statusOf({ read_date: '2025-01-01' })).toBe('read')
    expect(statusOf({ reading_status: 'want' })).toBe('want')
    expect(statusOf({})).toBe('none')
    expect(statusOf(null)).toBe('none')
  })
})

describe('seriesText', () => {
  const t = (key, { series, n }) => `${series} #${n}`
  it('com e sem volume; vírgula decimal no pt', () => {
    expect(seriesText({ series: 'Duna', series_index: 2 }, t, 'pt-BR')).toBe('Duna #2')
    expect(seriesText({ series: 'Duna', series_index: '1.5' }, t, 'pt-BR')).toBe('Duna #1,5')
    expect(seriesText({ series: 'Duna', series_index: null }, t, 'pt-BR')).toBe('Duna')
    expect(seriesText({}, t, 'pt-BR')).toBe('')
  })
})

describe('cores por nome', () => {
  it('mesmo nome, mesma cor; sempre uma das 6', () => {
    expect(tagColorName('Fantasia')).toBe(tagColorName('Fantasia'))
    for (const name of ['', 'a', 'Ficção', '2026', 'Machado de Assis']) expect(TAG_COLOR_NAMES).toContain(tagColorName(name))
    expect(colorFor('Fantasia')).toBe(`var(--${tagColorName('Fantasia')})`)
  })

  it('nomes parecidos não caem todos na mesma cor', () => {
    const years = ['2019', '2020', '2021', '2022', '2023', '2024', '2025', '2026']
    expect(new Set(years.map(tagColorName)).size).toBeGreaterThan(3)
  })
})

describe('colorsFor (cores de uma lista)', () => {
  const genres = ['Fantasia', 'Ficção científica', 'Romance', 'Terror', 'Clássicos', 'Literatura brasileira', 'Não ficção', 'Biografia', 'História', 'Poesia']

  it('até 6 nomes, nenhuma cor repete', () => {
    for (let n = 1; n <= 6; n++) {
      const colors = colorsFor(genres.slice(0, n))
      expect(new Set(colors.values()).size).toBe(n)
    }
  })

  it('o primeiro fica com a própria cor; quem não colide também', () => {
    const colors = colorsFor(genres)
    expect(colors.get('Fantasia')).toBe(colorFor('Fantasia'))
    const alone = colorsFor(['Terror'])
    expect(alone.get('Terror')).toBe(colorFor('Terror'))
  })

  it('mais de 6: vizinhos nunca iguais e as 6 cores usadas antes de repetir', () => {
    const names = Array.from({ length: 40 }, (_, i) => `Nome ${i}`)
    const list = [...colorsFor(names).values()]
    expect(list).toHaveLength(40)
    for (let i = 1; i < list.length; i++) expect(list[i]).not.toBe(list[i - 1])
    expect(new Set(list.slice(0, 6)).size).toBe(6)
  })

  it('nome repetido ganha a mesma cor e não gasta outra', () => {
    const colors = colorsFor(['A', 'B', 'A', 2026])
    expect(colors.size).toBe(3)
    expect(colors.get('2026')).toBeDefined()
  })

  it('a mesma lista dá sempre as mesmas cores', () => {
    expect([...colorsFor(genres)]).toEqual([...colorsFor(genres)])
  })
})
