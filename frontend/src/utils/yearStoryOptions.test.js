import { describe, expect, it } from 'vitest'
import { memoryStorage } from './memoryStorage.js'
import {
  isStoryCustomized, normalizeStoryOptions, readStoryOptions, resetStoryOptions, saveStoryOptions, setStoryContent,
  STORY_OPTIONS_KEY, storyBooks, storyContentChoices, toggleStoryBook
} from './yearStoryOptions.js'

const ACCENTS = ['blue', 'green']
const DEFAULTS = { model: 'summary', background: 'dark', accent: null, content: {}, books: {} }

const data = (over = {}) => ({
  isCurrentYear: true,
  totals: { readings: 14, rated: 9 },
  goal: { target: 20, done: 14 },
  authors: [{ name: 'Clarice Lispector', count: 3 }],
  tags: [{ name: 'Contos', count: 4 }],
  ...over
})
const stateOf = args => Object.fromEntries(storyContentChoices({ model: 'summary', data: data(), ...args }).map(item => [item.key, item.on]))

describe('opções guardadas', () => {
  it('sem nada, com lixo ou com valores desconhecidos: o padrão', () => {
    expect(normalizeStoryOptions(undefined)).toEqual(DEFAULTS)
    expect(normalizeStoryOptions([1])).toEqual(DEFAULTS)
    expect(normalizeStoryOptions({ model: 'x', background: 3, accent: 'pink', content: { goal: 'sim', x: true }, books: { ano: [1], 2026: 'a' } }, ACCENTS)).toEqual(DEFAULTS)
  })

  it('volta como foi guardado', () => {
    const storage = memoryStorage()
    const options = { model: 'covers', background: 'light', accent: 'green', content: { goal: true }, books: { 2026: [3, 1] } }
    saveStoryOptions(options, storage)
    expect(readStoryOptions(ACCENTS, storage)).toEqual(options)
    storage.setItem(STORY_OPTIONS_KEY, '{quebrado')
    expect(readStoryOptions(ACCENTS, storage)).toEqual(DEFAULTS)
    expect(() => saveStoryOptions(options, () => { throw new Error('bloqueado') })).not.toThrow()
  })

  it('voltar ao padrão desfaz tudo, menos o modelo e os livros de outros anos', () => {
    const options = { model: 'covers', background: 'light', accent: 'green', content: { goal: true }, books: { 2025: [9], 2026: [3] } }
    expect(isStoryCustomized(options, 2026)).toBe(true)
    const reset = resetStoryOptions(options, 2026)
    expect(reset).toEqual({ ...DEFAULTS, model: 'covers', books: { 2025: [9] } })
    expect(isStoryCustomized(reset, 2026)).toBe(false)
  })
})

describe('o que aparece', () => {
  it('meta em aberto começa desligada; cumprida, ligada', () => {
    expect(stateOf().goal).toBe(false)
    expect(stateOf({ data: data({ goal: { target: 10, done: 14 } }) }).goal).toBe(true)
    expect(stateOf({ content: { goal: true } }).goal).toBe(true)
  })

  it('só oferece o que o ano tem e o modelo mostra', () => {
    const poor = data({ isCurrentYear: false, totals: { readings: 1, rated: 0 }, goal: null, authors: [{ name: 'A', count: 1 }], tags: [] })
    expect(Object.keys(stateOf({ data: poor }))).toEqual(['titles', 'numbers'])
    expect(Object.keys(stateOf({ model: 'covers', hasProfile: true }))).toEqual(['ratings', 'numbers', 'goal', 'author', 'tags', 'today', 'profile'])
    expect(stateOf({ model: 'numbers' })).not.toHaveProperty('titles')
  })

  it('meta e notas somem com o que as mostra desligado', () => {
    expect(stateOf({ content: { numbers: false } })).not.toHaveProperty('goal')
    expect(stateOf({ content: { numbers: false } })).toHaveProperty('ratings')
    expect(stateOf({ content: { numbers: false, titles: false } })).not.toHaveProperty('ratings')
  })

  it('barras por mês ocupam o lugar de autor e categorias quando faltam', () => {
    expect(stateOf().months).toBe(false)
    expect(stateOf({ data: data({ authors: [], tags: [] }) }).months).toBe(true)
    expect(stateOf({ model: 'numbers' }).months).toBe(true)
  })

  it('a data de hoje sai na época da retrospectiva', () => {
    expect(stateOf().today).toBe(true)
    expect(stateOf({ inSeason: true }).today).toBe(false)
  })

  it('escolha igual ao padrão não fica guardada', () => {
    const goal = { key: 'goal', byDefault: false }
    const on = setStoryContent({ tags: false }, goal, true)
    expect(on).toEqual({ tags: false, goal: true })
    expect(setStoryContent(on, goal, false)).toEqual({ tags: false })
  })
})

describe('livros da imagem', () => {
  const books = [1, 2, 3, 4].map(bookId => ({ bookId }))
  const automatic = books.slice(0, 2)

  it('os escolhidos, na ordem; livro que saiu do ano é ignorado', () => {
    expect(storyBooks({ ids: [4, 99, 1], books, automatic, max: 5 }).map(b => b.bookId)).toEqual([4, 1])
    expect(storyBooks({ ids: [4, 3, 2], books, automatic, max: 2 }).map(b => b.bookId)).toEqual([4, 3])
  })

  it('sem escolha válida, os automáticos', () => {
    expect(storyBooks({ ids: [], books, automatic, max: 5 })).toEqual(automatic)
    expect(storyBooks({ ids: [99], books, automatic, max: 5 })).toEqual(automatic)
  })

  it('marcar com o limite cheio não tira nenhum', () => {
    expect(toggleStoryBook([1, 2], 3, 2)).toEqual([1, 2])
    expect(toggleStoryBook([1, 2], 1, 2)).toEqual([2])
    expect(toggleStoryBook([2], 3, 2)).toEqual([2, 3])
  })
})
