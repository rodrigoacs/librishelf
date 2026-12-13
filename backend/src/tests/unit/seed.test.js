import { describe, expect, it } from '@jest/globals'
import { ADJ_FORMS, fillTitle, mulberry32, uniqueTitle } from '../../scripts/seedTitles.js'
import { coverSvg, coverStyle, fitTitle, LAYOUTS, PALETTES } from '../../scripts/seedCovers.js'

const words = { pick: list => list[0], places: ['Vidro'], names: ['Dora'], nouns: ['Tempo'] }

describe('seed: títulos', () => {
  it('adjetivo concorda com o substantivo', () => {
    expect(fillTitle('A Coroa {adj:f}', words)).toBe('A Coroa Perdida')
    expect(fillTitle('Vozes {adj:fp}', words)).toBe('Vozes Perdidas')
    expect(fillTitle('Hábitos {adj:mp}', words)).toBe('Hábitos Perdidos')
    expect(fillTitle('O {noun} {adj}', words)).toBe('O Tempo Perdido')
    const invisible = ADJ_FORMS.find(forms => forms[0] === 'Invisível')
    expect(invisible).toEqual(['Invisível', 'Invisível', 'Invisíveis', 'Invisíveis'])
    expect(ADJ_FORMS.some(forms => forms[0] === 'Último')).toBe(false)
  })

  it('título repetido numera a partir do base, sem acumular sufixo', () => {
    const taken = new Set(['O Caso Secreto', 'O Caso Secreto II'])
    expect(uniqueTitle('Novo', taken)).toBe('Novo')
    expect(uniqueTitle('O Caso Secreto', taken)).toBe('O Caso Secreto III')
    const parts = new Set(['Sinal: Parte II', 'Sinal: Parte II, vol. 2'])
    expect(uniqueTitle('Sinal: Parte II', parts)).toBe('Sinal: Parte II, vol. 3')
  })

  it('mesma semente, mesma sequência', () => {
    const a = mulberry32(7)
    const b = mulberry32(7)
    expect([a(), a(), a()]).toEqual([b(), b(), b()])
  })
})

describe('seed: capas', () => {
  it('título encolhe para caber e nunca passa do limite de linhas', () => {
    expect(fitTitle('X')).toEqual({ size: 40, lines: ['X'] })
    const long = fitTitle('Pequeno Tratado do Labirinto: Parte II, vol. 2 e Outras Coisas Muito Compridas Demais Mesmo')
    expect(long.size).toBe(20)
    expect(long.lines.length).toBeLessThanOrEqual(4)
    expect(long.lines.at(-1).endsWith('…')).toBe(true)
  })

  it('mesma obra e semente = mesma capa; o gênero escolhe o layout', () => {
    const args = { title: 'A Coroa Dourada', authors: ['Dora Fontana'], genre: 'Fantasia', index: 3, seed: 42 }
    expect(coverSvg(args)).toBe(coverSvg(args))
    const layouts = new Set(Array.from({ length: 30 }, (_, index) => coverStyle({ genre: 'Fantasia', index, seed: 42 }).layout))
    expect([...layouts].every(layout => ['ornament', 'sun'].includes(layout))).toBe(true)
    expect(LAYOUTS).toHaveLength(8)
    expect(PALETTES).toHaveLength(16)
  })

  it('escapa o texto e tem grão e luz de lombada', () => {
    const svg = coverSvg({ title: 'Tom & <Jerry>', authors: ['A "B"'], genre: 'Infantil', index: 1, seed: 1 })
    expect(svg).toContain('&amp;')
    expect(svg).toContain('&lt;Jerry&gt;')
    expect(svg).not.toContain('<Jerry>')
    expect(svg).toContain('feTurbulence')
    expect(svg).toContain('url(#spine)')
  })
})
