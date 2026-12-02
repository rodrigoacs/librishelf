import { LIBRARY_PAGES } from './navigation.js'

/**
 * Barra de abas do celular (redesign HIG): Início, Biblioteca, Comunidade e
 * Painel. Cada aba acende também nas subtelas dela: Listas, Autores,
 * Editoras, Categorias e Empréstimos moram na Biblioteca (/books/*); a
 * Retrospectiva e a Conta abrem a partir do Início.
 */
export const TAB_ROUTES = {
  home: ['home', 'year', 'settings'],
  library: ['library', ...LIBRARY_PAGES, 'list'],
  community: ['community'],
  dashboard: ['dashboard']
}

/** Aba acesa para a rota atual (nome da rota do vue-router); null = nenhuma. */
export function activeTab(routeName) {
  for (const [tab, names] of Object.entries(TAB_ROUTES)) {
    if (names.includes(routeName)) return tab
  }
  return null
}

/**
 * Destino aceso entre `ids` para a rota atual: o próprio, se estiver na
 * lista (a Conta no menu lateral); senão a aba dona da rota (subtelas da
 * Biblioteca acendem a Biblioteca). null = nenhum.
 */
export function activeDestination(ids, routeName) {
  if (ids.includes(routeName)) return routeName
  const tab = activeTab(routeName)
  return ids.includes(tab) ? tab : null
}

const NO_KEYBOARD = new Set(['checkbox', 'radio', 'button', 'submit', 'reset', 'range', 'color', 'file', 'image', 'hidden'])

/**
 * true quando o foco abre o teclado (campo de texto, área de texto, editável).
 * Com o teclado aberto a barra de abas sai de cena.
 */
export function opensKeyboard(element) {
  if (!element || element.nodeType !== 1) return false
  if (element.isContentEditable) return true
  const tag = element.tagName
  if (tag === 'TEXTAREA') return !element.readOnly && !element.disabled
  if (tag !== 'INPUT') return false
  const type = (element.getAttribute('type') || 'text').toLowerCase()
  return !NO_KEYBOARD.has(type) && !element.readOnly && !element.disabled
}
