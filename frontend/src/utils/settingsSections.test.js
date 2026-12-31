import { describe, expect, it } from 'vitest'
import pt from '../locales/pt.json'
import en from '../locales/en.json'
import { SETTINGS_SECTIONS, searchSettings, sectionFromRoute } from './settingsSections.js'

const lookup = messages => key => key.split('.').reduce((node, part) => node?.[part], messages)

describe('seções da Conta', () => {
  it('nome e termos de cada seção existem nos dois idiomas', () => {
    for (const messages of [pt, en]) {
      for (const section of SETTINGS_SECTIONS) {
        for (const key of [`settings.sections.${section.id}`, ...section.terms]) {
          expect(lookup(messages)(key), key).toEqual(expect.any(String))
        }
      }
    }
  })

  it('endereço: ?section=, âncora antiga dos e-mails ou nada', () => {
    expect(sectionFromRoute({ query: { section: 'plan' } })).toBe('plan')
    expect(sectionFromRoute({ query: {}, hash: '#settings-backup' })).toBe('data')
    expect(sectionFromRoute({ query: { section: 'x' }, hash: '#outra' })).toBeNull()
    expect(sectionFromRoute()).toBeNull()
  })

  it('busca sem acento, pelo item ou pela seção inteira', () => {
    const t = lookup(pt)
    expect(searchSettings('SENHA', t).map(item => item.section.id)).toEqual(['security'])
    expect(searchSettings('historico', t)).toHaveLength(1)
    const data = SETTINGS_SECTIONS.find(section => section.id === 'data')
    expect(searchSettings('seus dados', t)).toHaveLength(data.terms.length)
    expect(searchSettings('  ', t)).toEqual([])
  })

  it('cancelar e desistir só para quem tem o quê; os outros vão ao plano atual', () => {
    const t = lookup(pt)
    const labels = (text, plan) => searchSettings(text, t, plan).map(item => item.label)
    const purchase = { current: { kind: 'annual', source: 'mercadopago' }, subscription: null }
    expect(labels('cancelar', { subscription: { status: 'active' } })).toEqual(['Cancelar assinatura'])
    expect(labels('cancelar', null)).toEqual(['Plano atual'])
    expect(labels('cancelar', purchase)).toEqual(['Plano atual'])
    expect(labels('desistir', purchase)).toEqual(['Desistir da compra'])
    // A seção inteira não repete a linha
    expect(labels('plano', null)).toEqual(['Plano atual', 'Histórico de cobranças'])
  })
})
