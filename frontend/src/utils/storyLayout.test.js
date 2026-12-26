import { describe, expect, it } from 'vitest'
import { coverGrid, podium, podiumLimits, stack } from './storyLayout.js'

const PAGE = { top: 100, bottom: 1100, minGap: 20, maxGap: 90 }

describe('stack', () => {
  it('o elástico fica com a sobra; o primeiro no alto e o último no pé', () => {
    const { items, fits } = stack([{ height: 100 }, { min: 200, max: 900 }, { height: 50 }], PAGE)
    expect(fits).toBe(true)
    expect(items).toEqual([{ y: 100, height: 100 }, { y: 220, height: 810 }, { y: 1050, height: 50 }])
  })

  it('sobrando muito, o respiro para no máximo e o miolo fica no centro', () => {
    const { items } = stack([{ height: 100 }, { height: 100 }, { height: 100 }, { height: 100 }], PAGE)
    expect(items.map(item => item.y)).toEqual([100, 455, 645, 1000])
  })

  it('avisa quando o elástico não chega ao mínimo', () => {
    expect(stack([{ height: 700 }, { min: 300, max: 500 }, { height: 100 }], PAGE).fits).toBe(false)
  })
})

describe('podium', () => {
  for (const count of [1, 2, 3, 4, 5]) {
    it(`${count} livro(s): dentro da largura, em pé na prateleira e o primeiro na frente`, () => {
      for (const height of Object.values(podiumLimits(count))) {
        const covers = podium(count, height, 920)
        expect(covers.map(cover => cover.index)).toEqual(Array.from({ length: count }, (_, i) => count - 1 - i))
        for (const { x, y, w, h } of covers) {
          expect(x).toBeGreaterThanOrEqual(-0.01)
          expect(x + w).toBeLessThanOrEqual(920.01)
          expect(y + h).toBeCloseTo(height)
        }
        expect(covers.at(-1).h).toBeCloseTo(height)
      }
    })
  }
})

describe('coverGrid', () => {
  it('escolhe a divisão com as maiores capas e centra a última fileira', () => {
    const five = coverGrid(5, 920, 1000)
    expect(five.filter(box => box.y === five[0].y)).toHaveLength(3)
    expect(five[3].x + five[4].x + five[4].w).toBeCloseTo(920)
  })

  for (const count of [1, 2, 3, 4, 6, 7, 9]) {
    it(`${count} capa(s) cabem na área`, () => {
      for (const { x, y, w, h } of coverGrid(count, 920, 700)) {
        expect(x).toBeGreaterThanOrEqual(-0.01)
        expect(x + w).toBeLessThanOrEqual(920.01)
        expect(y).toBeGreaterThanOrEqual(-0.01)
        expect(y + h).toBeLessThanOrEqual(700.01)
      }
    })
  }
})
