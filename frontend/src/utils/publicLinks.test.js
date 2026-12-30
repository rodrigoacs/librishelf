import { describe, expect, it } from 'vitest'
import { bookLink, bookPageLink, inviteLink, listLink, profileLink, reviewLink } from './publicLinks.js'

const path = url => url.replace(/^https?:\/\/[^/]+/, '')

describe('links públicos', () => {
  it('cada tipo leva a própria origem', () => {
    expect(path(inviteLink())).toBe('/?ref=leitor-convite')
    expect(path(profileLink('maria'))).toBe('/u/maria?ref=leitor-perfil')
    expect(path(bookLink('maria', 7))).toBe('/u/maria?book=7&ref=leitor-livro')
    expect(path(reviewLink('maria', 12))).toBe('/u/maria/reviews/12?ref=leitor-resenha')
    expect(path(bookPageLink({ key: 'OL45804W', title: 'Duna' }))).toBe('/book/OL45804W/duna?ref=leitor-pagina')
    expect(path(listLink('maria', { id: 3, title: 'Ficção científica' }))).toBe('/u/maria/lists/3/ficcao-cientifica?ref=leitor-lista')
  })
})
