import { createRouter, createWebHistory } from 'vue-router'
import { loadSession, isAuthenticated, clearSession } from '../services/session.js'
import { setSessionExpiredHandler, setProRequiredHandler } from '../services/fetchClient.js'
import { onProRequired } from '../services/plan.js'
import { setRouteTitle } from '../services/pageTitle.js'
import { installRouteFocus } from '../services/routeFocus.js'
import { waitForContent, waitForElement } from '../services/scrollRestore.js'
import { anchorId } from '../utils/anchor.js'
import { installViewTransitions } from '../services/viewTransitions.js'
import { rootRedirect } from '../utils/rootRoute.js'
import { captureUtm } from '../utils/utm.js'

/**
 * meta:
 *   requiresAuth — precisa de sessão; sem ela vai para /login?redirect=...
 *   requiresAdmin — só para admin; os outros veem a página "não encontrada"
 *   guestOnly    — login/cadastro; quem já está logado vai para o início
 *   standalone   — tela cheia, sem o menu lateral
 *   public       — acessível com ou sem sessão: carrega a sessão, se houver (e
 *                  mostra o menu, a não ser que seja standalone)
 *   landing      — a rota /: landing sem sessão, Início com ela (utils/rootRoute.js)
 *   acceptsRef   — lê o ?ref= de divulgação (utils/utm.js); fora delas o ?ref= é de outra coisa
 *   title        — chave de pageTitle.* para o título da aba (services/pageTitle.js),
 *                  ou função que devolve a chave
 *   noindex      — fora de buscadores; 'server' = o nginx decide (ver pageTitle.js)
 *   depth        — profundidade para a transição no celular: 1 (padrão) = aba,
 *                  2 = subtela ou detalhe, 3 = detalhe da subtela (mais fundo
 *                  desliza de lado; na mesma profundidade, troca na hora)
 *
 * Views carregadas sob demanda: o chart.js do Dashboard e as telas internas
 * não entram no bundle do login.
 */

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    // Sem sessão: a landing; com sessão: o Início (views/Root.vue, utils/rootRoute.js)
    { path: '/', name: 'home', component: () => import('../views/Root.vue'), meta: { landing: true, public: true, acceptsRef: true, title: () => (isAuthenticated.value ? 'home' : 'landing') } },
    { path: '/books', name: 'library', component: () => import('../views/Library.vue'), meta: { requiresAuth: true, title: 'library' } },
    // Subtelas da Biblioteca (redesign HIG): a aba Biblioteca fica acesa em
    // /books/*; os endereços antigos (/lists, /authors...) redirecionam
    { path: '/books/lists', name: 'lists', component: () => import('../views/Lists.vue'), meta: { requiresAuth: true, title: 'lists', depth: 2 } },
    { path: '/books/lists/:id(\\d+)', name: 'list', component: () => import('../views/ListDetail.vue'), meta: { requiresAuth: true, title: 'list', depth: 3 } },
    { path: '/books/authors', name: 'authors', component: () => import('../views/Author.vue'), meta: { requiresAuth: true, title: 'authors', depth: 2 } },
    { path: '/books/publishers', name: 'publishers', component: () => import('../views/Publisher.vue'), meta: { requiresAuth: true, title: 'publishers', depth: 2 } },
    { path: '/books/tags', name: 'tags', component: () => import('../views/Tags.vue'), meta: { requiresAuth: true, title: 'tags', depth: 2 } },
    { path: '/books/loans', name: 'loans', component: () => import('../views/Loans.vue'), meta: { requiresAuth: true, title: 'loans', depth: 2 } },
    { path: '/lists', redirect: to => ({ name: 'lists', query: to.query, hash: to.hash }) },
    { path: '/lists/:id(\\d+)', redirect: to => ({ name: 'list', params: to.params, query: to.query, hash: to.hash }) },
    { path: '/authors', redirect: to => ({ name: 'authors', query: to.query, hash: to.hash }) },
    { path: '/publishers', redirect: to => ({ name: 'publishers', query: to.query, hash: to.hash }) },
    { path: '/tags', redirect: to => ({ name: 'tags', query: to.query, hash: to.hash }) },
    { path: '/loans', redirect: to => ({ name: 'loans', query: to.query, hash: to.hash }) },
    { path: '/year/:year(\\d{4})?', name: 'year', component: () => import('../views/YearInBooks.vue'), meta: { requiresAuth: true, title: 'year', depth: 2 } },
    { path: '/dashboard', name: 'dashboard', component: () => import('../views/Dashboard.vue'), meta: { requiresAuth: true, title: 'dashboard' } },
    { path: '/community', name: 'community', component: () => import('../views/Community.vue'), meta: { requiresAuth: true, title: 'community' } },
    { path: '/settings', name: 'settings', component: () => import('../views/Settings.vue'), meta: { requiresAuth: true, title: 'settings' } },
    { path: '/admin', name: 'admin', component: () => import('../views/Admin.vue'), meta: { requiresAuth: true, requiresAdmin: true, title: 'admin', noindex: true } },

    { path: '/login', name: 'login', component: () => import('../views/Login.vue'), meta: { guestOnly: true, standalone: true, acceptsRef: true, title: 'login' } },
    { path: '/register', name: 'register', component: () => import('../views/Register.vue'), meta: { guestOnly: true, standalone: true, acceptsRef: true, title: 'register' } },

    { path: '/forgot-password', name: 'forgot-password', component: () => import('../views/ForgotPassword.vue'), meta: { standalone: true, title: 'forgotPassword' } },
    { path: '/reset-password', name: 'reset-password', component: () => import('../views/ResetPassword.vue'), meta: { standalone: true, title: 'resetPassword' } },
    { path: '/welcome', name: 'onboarding', component: () => import('../views/Onboarding.vue'), meta: { requiresAuth: true, standalone: true, title: 'onboarding' } },
    { path: '/verify-email', name: 'verify-email', component: () => import('../views/VerifyEmail.vue'), meta: { standalone: true, title: 'verifyEmail' } },
    { path: '/unsubscribe', name: 'unsubscribe', component: () => import('../views/Unsubscribe.vue'), meta: { standalone: true, title: 'unsubscribe', noindex: true } },
    { path: '/moderation', name: 'moderation', component: () => import('../views/Moderation.vue'), meta: { standalone: true, title: 'moderation', noindex: true } },

    { path: '/u/:username', name: 'public-library', component: () => import('../views/PublicLibrary.vue'), meta: { standalone: true, public: true, acceptsRef: true, title: 'publicLibrary', noindex: 'server' } },
    { path: '/u/:username/lists/:id(\\d+)/:slug?', name: 'public-list', component: () => import('../views/PublicList.vue'), meta: { standalone: true, public: true, acceptsRef: true, title: 'publicList', noindex: 'server' } },
    { path: '/u/:username/reviews/:id(\\d+)', name: 'public-review', component: () => import('../views/PublicReview.vue'), meta: { standalone: true, public: true, acceptsRef: true, title: 'publicReview', noindex: 'server' } },
    { path: '/book/:key/:slug?', name: 'book-page', component: () => import('../views/BookPage.vue'), meta: { standalone: true, public: true, acceptsRef: true, title: 'bookPage', noindex: 'server' } },
    { path: '/terms', name: 'terms', component: () => import('../views/Legal.vue'), props: { doc: 'terms' }, meta: { public: true, title: 'terms' } },
    { path: '/privacy', name: 'privacy', component: () => import('../views/Legal.vue'), props: { doc: 'privacy' }, meta: { public: true, title: 'privacy' } },
    { path: '/license', name: 'license', component: () => import('../views/Legal.vue'), props: { doc: 'license' }, meta: { public: true, title: 'license' } },
    { path: '/import', name: 'import', component: () => import('../views/Import.vue'), meta: { requiresAuth: true, title: 'import', depth: 2 } },
    { path: '/import/skoob', name: 'import-skoob', component: () => import('../views/ImportSkoob.vue'), meta: { public: true, title: 'importSkoob', depth: 2 } },
    { path: '/pricing', name: 'pricing', component: () => import('../views/Pricing.vue'), meta: { public: true, title: 'pricing' } },
    { path: '/plan/return', name: 'plan-return', component: () => import('../views/PlanReturn.vue'), meta: { requiresAuth: true, title: 'planReturn', noindex: true, depth: 2 } },

    { path: '/:pathMatch(.*)*', name: 'not-found', component: () => import('../views/NotFound.vue'), meta: { public: true, title: 'notFound' } }
  ],
  scrollBehavior(to, from, savedPosition) {
    // Voltar/avançar: espera a tela carregar o conteúdo (services/scrollRestore.js)
    // antes de devolver a posição; senão a página ainda está curta e para no topo.
    if (savedPosition) return waitForContent().then(() => savedPosition)
    // Link para uma seção (#settings-notifications, do descadastro): rola até
    // ela quando aparecer (a Conta monta as seções depois de carregar)
    const anchor = anchorId(to.hash)
    if (anchor) {
      return waitForContent().then(() => waitForElement(anchor)).then(el => (el ? { el, top: 16 + (parseFloat(getComputedStyle(el).scrollMarginTop) || 0) } : { top: 0 }))
    }
    // Mesma tela, só a query mudou (livro aberto em ?book=, filtros): não rola
    if (to.path === from.path) return false
    return { top: 0 }
  }
})

function safeRedirect(target) {
  // Só caminhos internos: evita open redirect com ?redirect=https://...
  return typeof target === 'string' && target.startsWith('/') && !target.startsWith('//') ? target : '/'
}

router.beforeEach(async (to) => {
  // Link de divulgação (pacote 63): guarda a campanha e limpa a URL antes de
  // tudo. Senão o guarda de login abaixo levaria os utm_* para dentro do
  // ?redirect= (o link do anúncio aponta para /, que pede login).
  const clean = captureUtm(to)
  if (clean) return clean

  if (to.meta.landing) return rootRedirect(await loadSession())

  if (to.meta.requiresAuth) {
    const user = await loadSession()
    if (!user) {
      return { name: 'login', query: to.fullPath !== '/' ? { redirect: to.fullPath } : {} }
    }
    // Não confirma que a área existe: mesma tela de endereço inexistente, sem mudar a URL
    if (to.meta.requiresAdmin && !user.isAdmin) {
      return { name: 'not-found', params: { pathMatch: to.path.slice(1).split('/') }, query: to.query, hash: to.hash }
    }
    return true
  }

  if (to.meta.guestOnly) {
    const user = await loadSession()
    if (user) return safeRedirect(to.query.redirect)
    return true
  }

  // Páginas públicas: tenta descobrir a sessão sem bloquear quem não tem.
  if (to.meta.public && !isAuthenticated.value) {
    await loadSession()
  }

  return true
})

router.afterEach(to => setRouteTitle(to))

// 401 em chamada autenticada: limpa a sessão e vai ao login guardando a rota.
// Fica aqui para o session.js não importar o router.
setSessionExpiredHandler(({ silent }) => {
  clearSession()
  if (silent) return

  const current = router.currentRoute.value
  if (current.meta.requiresAuth || current.meta.landing) {
    router.replace({ name: 'login', query: current.fullPath !== '/' ? { redirect: current.fullPath } : {} })
  }
})
// PRO_REQUIRED: o plano pode ter mudado; recarrega o /auth/me (services/plan.js)
setProRequiredHandler(onProRequired)
installRouteFocus(router)
installViewTransitions(router)

export { safeRedirect }
export default router
