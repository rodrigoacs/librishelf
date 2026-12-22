import { SystemBars, SystemBarsStyle } from '@capacitor/core'
import { App } from '@capacitor/app'
import { SplashScreen } from '@capacitor/splash-screen'
import { SecureStorage } from '@aparajita/capacitor-secure-storage'
import { APP_VERSION, PLATFORM, PRO_SALES, PUSH_AVAILABLE, SITE_HOST } from '../../config/app.js'
import { startAppSession } from '../appSession.js'
import { overlayDepth } from '../backStack.js'
import { inAppPath } from '../../utils/appLinks.js'
import { startPush } from './push.js'

/** Antes do router: a primeira navegação já precisa do token. */
export async function prepare() {
  // Aberto por um link, ainda sem nenhum toque: o foco posto no título não acende o anel
  document.documentElement.dataset.input ??= 'touch'
  await startAppSession({
    platform: PLATFORM,
    version: APP_VERSION,
    store: {
      get: key => SecureStorage.get(key),
      set: (key, value) => SecureStorage.set(key, value),
      remove: key => SecureStorage.remove(key)
    }
  })
}

// Telas de onde o voltar do Android sai do app em vez de andar no histórico
const EXIT_ROUTES = ['home', 'login']

function handleBackButton(router) {
  App.addListener('backButton', ({ canGoBack }) => {
    const leaving = overlayDepth() === 0 && EXIT_ROUTES.includes(router.currentRoute.value.name)
    if (leaving || !canGoBack) App.minimizeApp()
    else window.history.back()
  })
}

/** Links de librishelf.com abertos no app (e-mail, WhatsApp): vão para a tela certa. */
function handleLinks(router) {
  App.addListener('appUrlOpen', ({ url }) => {
    const path = inAppPath(url, SITE_HOST)
    if (path) router.push(path)
  })
}

/** Hora e bateria legíveis sobre o fundo do tema (claro, escuro e os do Pro). */
function followTheme() {
  const root = document.documentElement
  const apply = () => SystemBars.setStyle({
    style: root.dataset.theme === 'light' ? SystemBarsStyle.Light : SystemBarsStyle.Dark
  }).catch(() => {})
  apply()
  new MutationObserver(apply).observe(root, { attributes: true, attributeFilter: ['data-theme'] })
}

/** Depois de montar: a tela de abertura sai quando já há o que mostrar. */
export async function ready(router) {
  handleBackButton(router)
  handleLinks(router)
  followTheme()
  if (PUSH_AVAILABLE) startPush(router).catch(() => { /* sem avisos o app funciona igual */ })
  if (PRO_SALES === 'apple') {
    import('./purchases.js').then(({ startPurchases }) => startPurchases()).catch(() => { /* a tela de planos mostra o erro */ })
  }
  await router.isReady().catch(() => {})
  await SplashScreen.hide()
}
