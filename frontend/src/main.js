// Primeiro: o voltar do celular que fecha folhas e o menu precisa ouvir o
// popstate antes do vue-router (services/backStack.js)
import './services/backStack.js'
import { createApp } from 'vue'
import i18n, { i18nReady } from './i18n'
import App from './App.vue'
import router from './router'
import tooltip from './directives/tooltip.js'

import '@fontsource-variable/inter'
import '@fontsource-variable/source-serif-4'
import 'primeicons/primeicons.css'
import './assets/main.css'
import './assets/palettes.css'

// Registra o tratamento de sessão expirada antes da primeira requisição.
import './services/session.js'
import { initTheme } from './composables/useTheme.js'
import { registerServiceWorker, reloadOnStaleChunks } from './services/pwa.js'
import { addToast } from './services/toast.js'
import { installPress } from './services/press.js'
import { installInputModality } from './services/inputModality.js'
import { installErrorReporter } from './services/errorReporter.js'

// O token da sessão precisa estar na memória antes da primeira navegação
if (import.meta.env.MODE === 'app') await (await import('./services/native/boot.js')).prepare()

initTheme()
installPress()
installInputModality()
reloadOnStaleChunks()
// Versão nova do app instalada com esta aba aberta: a próxima tela já vem dela
registerServiceWorker({
  onUpdated: () => addToast({ severity: 'info', summary: i18n.global.t('offline.updatedTitle'), detail: i18n.global.t('offline.updatedText'), life: 8000 })
})

const app = createApp(App)
// Erros do navegador vão para o Admin (pacote 37)
installErrorReporter(app)

app.use(i18n)
app.directive('tooltip', tooltip)

// Monta com o idioma já carregado (sem piscar as chaves na tela)
i18nReady.finally(async () => {
  app.use(router)
  app.mount('#app')
  if (import.meta.env.MODE === 'app') (await import('./services/native/boot.js')).ready(router)
})
