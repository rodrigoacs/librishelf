import { describe, expect, it } from 'vitest'
import { DESTINATIONS, LIBRARY_PAGES, SIDEBAR, SIDEBAR_ACCOUNT, TABS, destinations } from './navigation.js'
import { readFileSync } from 'node:fs'

// O roteador puxa i18n e o documento; aqui basta o texto das rotas
const routerSource = readFileSync(new URL('../router/index.js', import.meta.url), 'utf8')

describe('destinos do app', () => {
  it('cada destino é uma rota com o mesmo nome e o mesmo endereço', () => {
    for (const [name, dest] of Object.entries(DESTINATIONS)) {
      expect(routerSource, name).toContain(`{ path: '${dest.path}', name: '${name}',`)
    }
  })

  it('abas, menu e atalhos só usam destinos conhecidos', () => {
    for (const id of [...TABS, ...SIDEBAR, ...SIDEBAR_ACCOUNT, ...LIBRARY_PAGES]) expect(DESTINATIONS[id], id).toBeTruthy()
  })

  it('o menu lateral tem as mesmas abas do celular, na mesma ordem', () => {
    expect(SIDEBAR).toEqual(TABS)
  })

  it('traduz o rótulo e junta os campos extras', () => {
    const t = key => `<${key}>`
    expect(destinations(['home', 'community'], t, { community: { badge: 3 } })).toEqual([
      { id: 'home', path: '/', icon: 'pi pi-home', label: '<menu.home>' },
      { id: 'community', path: '/community', icon: 'pi pi-globe', label: '<menu.community>', badge: 3 }
    ])
  })
})
