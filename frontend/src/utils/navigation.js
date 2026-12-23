/**
 * Destinos do app, num lugar só: o menu lateral (NavLinks), a barra de abas
 * do celular (TabBar) e os atalhos da Biblioteca (LibraryShortcuts) escolhem
 * daqui quais mostram. A chave é o nome da rota no vue-router.
 */
export const DESTINATIONS = {
  home: { path: '/', icon: 'pi pi-home', label: 'menu.home' },
  library: { path: '/books', icon: 'pi pi-book', label: 'menu.library' },
  lists: { path: '/books/lists', icon: 'pi pi-list', label: 'menu.lists' },
  authors: { path: '/books/authors', icon: 'pi pi-users', label: 'menu.authors' },
  publishers: { path: '/books/publishers', icon: 'pi pi-building', label: 'menu.publishers' },
  tags: { path: '/books/tags', icon: 'pi pi-tags', label: 'menu.categories' },
  loans: { path: '/books/loans', icon: 'pi pi-arrow-up-right', label: 'menu.loans' },
  dashboard: { path: '/dashboard', icon: 'pi pi-chart-bar', label: 'menu.dashboard' },
  community: { path: '/community', icon: 'pi pi-globe', label: 'menu.community' },
  settings: { path: '/settings', icon: 'pi pi-user', label: 'menu.settings' },
  admin: { path: '/admin', icon: 'pi pi-shield', label: 'menu.admin' }
}

/** Subtelas da Biblioteca (/books/*). */
export const LIBRARY_PAGES = ['lists', 'authors', 'loans', 'publishers', 'tags']
/** Destas, as que ficam no "Mais" dos atalhos. */
export const LIBRARY_MORE_PAGES = ['publishers', 'tags']

/** Abas do celular. */
export const TABS = ['home', 'library', 'community', 'dashboard']

/**
 * Menu lateral (computador e tablet): as mesmas abas do celular e, depois
 * de um separador, a Conta (o Admin entra só para quem é admin). As
 * subtelas da Biblioteca ficam nos atalhos dela, como no celular.
 */
export const SIDEBAR = TABS
export const SIDEBAR_ACCOUNT = ['settings']

/**
 * Lista pronta para o template: `{ id, path, icon, label }` com o rótulo já
 * traduzido. `extra` junta campos por destino (ex.: `{ community: { badge } }`).
 */
export function destinations(ids, t, extra = {}) {
  return ids.map(id => ({ id, ...DESTINATIONS[id], label: t(DESTINATIONS[id].label), ...extra[id] }))
}
