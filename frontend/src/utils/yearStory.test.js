import { describe, expect, it } from 'vitest'
import { storyTheme } from './storyTheme.js'
import { composeYearStory } from './yearStory.js'
import { daysOfYear, yearStoryContent } from './yearStoryContent.js'
import { storyContentChoices } from './yearStoryOptions.js'

const t = (key, values) => `${key.replace('year.', '')}${values === undefined ? '' : `(${typeof values === 'object' ? Object.values(values).join(',') : values})`}`
const format = { number: String, decimal: value => value.toFixed(1), monthName: month => `mês ${month}`, monthShort: month => 'JFMAMJJASOND'[month - 1] }

const LONG = 'A inacreditável e comprida história de um título que não cabe em uma linha só'
const book = (bookId, over = {}) => ({ bookId, coverVersion: null, title: LONG, authors: 'Carolina Maria de Jesus', rating: 5, finishedOn: '2025-07-02', ...over })
const books = count => Array.from({ length: count }, (_, i) => book(i + 1))

const year = (over = {}) => ({
  year: 2025,
  isCurrentYear: false,
  totals: { readings: 24, rereads: 2, pages: 7912, averageRating: 4.6, rated: 20, reviews: 18 },
  previousYear: 22,
  goal: { target: 20, done: 24 },
  months: [2, 1, 3, 0, 2, 4, 1, 2, 3, 2, 1, 3],
  authors: [{ name: 'Fiódor Dostoiévski', count: 3 }],
  authorBooks: books(3),
  tags: [{ name: 'Literatura brasileira' }, { name: 'Ficção científica' }, { name: 'Romance' }],
  ...over
})

function contentOf({ data = year(), model = 'summary', on = {}, count = 5 } = {}) {
  const shown = Object.fromEntries(storyContentChoices({ model, content: on, data, hasProfile: true }).map(item => [item.key, item.on]))
  return yearStoryContent({ data, model, shown, books: books(count), address: 'librishelf.com/u/maria', todayLabel: 'Até 26 de dezembro', t, format, now: new Date(2025, 0, 10) })
}

/** Canvas de mentira: letra com largura fixa e registro de onde cada texto e capa saiu. */
function fakeInk() {
  const marks = []
  const size = font => Number(/(\d+(?:\.\d+)?)px/.exec(font)[1])
  const ctx = new Proxy({ font: '10px x', textAlign: 'left' }, {
    get(target, key) {
      if (key in target) return target[key]
      if (key === 'measureText') return text => ({ width: text.length * size(target.font) * 0.52, actualBoundingBoxAscent: size(target.font) * 0.7 })
      if (key === 'fillText') {
        return (text, x, y) => {
          const width = text.length * size(target.font) * 0.52
          marks.push({ text, x: target.textAlign === 'right' ? x - width : target.textAlign === 'center' ? x - width / 2 : x, y, width })
        }
      }
      if (key === 'translate') return (x, y) => { target.at = { x, y } }
      if (key === 'createLinearGradient') return () => ({ addColorStop() {} })
      return () => {}
    }
  })
  return { ink: { ctx, theme: storyTheme([37, 99, 235]), cover: () => null }, marks }
}

describe('composeYearStory', () => {
  const EVERYTHING = { titles: true, ratings: true, numbers: true, goal: true, months: true, author: true, tags: true, today: true }

  for (const model of ['summary', 'covers', 'numbers']) {
    for (const [name, on] of [['tudo ligado', EVERYTHING], ['padrão', {}], ['tudo desligado', Object.fromEntries(Object.keys(EVERYTHING).map(key => [key, false]))]]) {
      it(`${model}, ${name}: nada sai da área livre nem passa por cima do bloco seguinte`, () => {
        for (const count of model === 'covers' ? [1, 4, 9] : [1, 2, 3, 4, 5]) {
          const { ink } = fakeInk()
          const placed = composeYearStory(ink, contentOf({ model, on, count, data: year({ isCurrentYear: true }) }))
          expect(placed[0].y).toBe(196)
          expect(placed.at(-1).y + placed.at(-1).height).toBeCloseTo(1824)
          placed.slice(1).forEach((block, i) => {
            expect(block.y, `${count} livros, bloco ${i + 1}`).toBeGreaterThanOrEqual(placed[i].y + placed[i].height)
          })
        }
      })
    }
  }

  it('textos compridos ficam dentro das margens', () => {
    for (const model of ['summary', 'covers', 'numbers']) {
      const { ink, marks } = fakeInk()
      for (const block of composeYearStory(ink, contentOf({ model, on: EVERYTHING }))) block.draw(block.y, block.height)
      // Os textos das capas desenhadas saem com a origem na capa; aqui interessam os da página
      const page = marks.filter(mark => mark.y > 196)
      expect(page.length).toBeGreaterThan(8)
      for (const { text, x, width } of page) {
        expect(x + width, text).toBeLessThanOrEqual(1001)
      }
    }
  })
})

describe('yearStoryContent', () => {
  it('meta cumprida no número de livros; em aberto, só se a pessoa ligar', () => {
    expect(contentOf().stats[0]).toMatchObject({ value: '24', note: 'storyGoalMet(20)', check: true })
    const open = year({ goal: { target: 30, done: 24 } })
    expect(contentOf({ data: open }).stats[0]).toMatchObject({ note: 'storyMore(2,2024)' })
    expect(contentOf({ data: open, on: { goal: true } }).stats[0]).toMatchObject({ note: 'storyGoalOpen(30)', check: false })
  })

  it('não compara quando o ano caiu ou não houve ano anterior', () => {
    expect(contentOf({ data: year({ goal: null, previousYear: 40 }) }).stats[0].note).toBeUndefined()
    expect(contentOf({ data: year({ goal: null, previousYear: 0 }) }).stats[0].note).toBeUndefined()
  })

  it('sem notas na lista, o mês da leitura; com notas desligadas, nenhum dos dois', () => {
    const data = year()
    const base = { data, model: 'summary', address: '', todayLabel: '', t, format }
    const shown = { titles: true, ratings: true }
    expect(yearStoryContent({ ...base, shown, books: [book(1, { rating: null })] }).books[0]).toMatchObject({ rating: null, when: 'mês 7' })
    expect(yearStoryContent({ ...base, shown: { titles: true }, books: [book(1)] }).books[0]).toMatchObject({ rating: null, when: '' })
  })

  it('modelo Números: o total vira o número grande e os outros três vão no cartão', () => {
    const content = contentOf({ model: 'numbers' })
    expect(content.hero.value).toBe('24')
    expect(content.stats.map(stat => stat.value)).toEqual(['7912', '4.6', '18'])
    expect(content.goal).toMatchObject({ value: 'storyGoalDone', ratio: 1, check: true })
  })

  it('páginas por dia: até hoje no ano corrente, o ano todo nos outros', () => {
    expect(daysOfYear(2026, true, new Date(2026, 0, 10))).toBe(10)
    expect(daysOfYear(2025, false)).toBe(365)
    expect(daysOfYear(2024, false)).toBe(366)
  })
})
