import { describe, expect, it } from 'vitest'
import { inertOutside } from './inertOutside.js'

// Árvore mínima: o que a função usa do DOM (children, contains, inert, tagName)
function node(name, children = []) {
  const el = { name, tagName: 'DIV', inert: false, children }
  el.contains = other => other === el || children.some(child => child.contains(other))
  return el
}

describe('inerte fora da tela cheia', () => {
  it('marca os irmãos fora do caminho e deixa os mantidos e o caminho até eles', () => {
    const dock = node('dock')
    const toast = node('toast')
    const page = node('page')
    const main = node('main', [toast, page])
    const app = node('app', [main, dock])
    const book = node('book')
    const body = node('body', [app, book])

    const restore = inertOutside(body, [book, dock, toast])
    expect(page.inert).toBe(true)
    expect([app.inert, main.inert, dock.inert, toast.inert, book.inert]).toEqual([false, false, false, false, false])

    restore()
    expect(page.inert).toBe(false)
  })

  it('não desfaz o que já estava inerte antes', () => {
    const before = node('before')
    before.inert = true
    const book = node('book')
    const body = node('body', [before, book])
    inertOutside(body, [book])()
    expect(before.inert).toBe(true)
  })
})
