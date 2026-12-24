import { describe, expect, it } from 'vitest'
import { createI18n } from 'vue-i18n'
import pt from '../locales/pt.json'
import { activityText } from './activity.js'

const { t } = createI18n({ legacy: false, locale: 'pt', messages: { pt } }).global
const people = (...names) => names.map(username => ({ username }))

describe('activityText', () => {
  it('uma, duas e várias pessoas', () => {
    expect(activityText({ kind: 'like', people: 1, actors: people('bia') }, t)).toBe('@bia curtiu')
    expect(activityText({ kind: 'comment', people: 2, actors: people('bia', 'edu') }, t)).toBe('@bia e @edu comentaram em')
    expect(activityText({ kind: 'follower', people: 5, actors: people('bia', 'edu', 'ana') }, t)).toBe('@bia e mais 4 leitores começaram a seguir você')
    expect(activityText({ kind: 'reply', people: 1, actors: people('bia') }, t)).toBe('@bia também comentou em')
  })
})
