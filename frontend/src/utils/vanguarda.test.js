import { describe, expect, it } from 'vitest'
import { loadVanguarda } from './vanguarda.js'

const answer = body => () => Promise.resolve(body)

describe('bloco da Vanguarda na landing', () => {
  it('com vagas: aparece com o número do servidor', async () => {
    expect(await loadVanguarda(answer({ slotsLeft: 63 }))).toEqual({ visible: true, slotsLeft: 63 })
  })

  it('sem vagas: some', async () => {
    expect(await loadVanguarda(answer({ slotsLeft: 0 }))).toEqual({ visible: false, slotsLeft: 0 })
  })

  it('sem limite: aparece sem número', async () => {
    expect(await loadVanguarda(answer({ slotsLeft: null }))).toEqual({ visible: true, slotsLeft: null })
  })

  it('endpoint fora do ar ou resposta estranha: some', async () => {
    const down = () => Promise.reject(Object.assign(new Error('Bad Gateway'), { status: 502 }))
    expect(await loadVanguarda(down)).toEqual({ visible: false, slotsLeft: 0 })
    for (const body of [undefined, {}, { slotsLeft: '12' }, { slotsLeft: -3 }, { slotsLeft: 2.5 }]) {
      expect(await loadVanguarda(answer(body))).toEqual({ visible: false, slotsLeft: 0 })
    }
  })
})
