<template>
  <UpdateRequired v-if="updateRequired" />
  <div
    v-else
    class="app-layout"
    :class="{ 'is-standalone': !showNavigation }"
  >
    <a
      class="skip-link"
      href="#main-content"
    >{{ t('common.skipToContent') }}</a>

    <!-- Celular: só a barra de abas (sem gaveta, sem barra do topo) -->
    <NavigationMenu v-if="showNavigation && !phone" />

    <main
      class="main-content"
      id="main-content"
      tabindex="-1"
    >
      <ToastHost />
      <ConfirmHost />
      <OfflineBanner />
      <EmailBanner
        v-if="showNavigation && currentUser && currentUser.emailVerified === false"
        :email="currentUser.email"
      />
      <router-view v-slot="{ Component }">
        <KeepAlive
          :key="calendarYear"
          :include="keptScreens"
        >
          <component :is="Component" />
        </KeepAlive>
      </router-view>
    </main>

    <TermsUpdateDialog v-if="needsTerms" />

    <!-- Comentários de um post; livro terminado; imagem para stories -->
    <PostSheet v-if="postSheetUsed" />
    <FinishedSheet v-if="finishedUsed" />
    <StorySheet v-if="storyUsed" />

    <TabBar v-if="showNavigation && phone" />
  </div>
</template>

<script setup>
import { computed, defineAsyncComponent, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useI18n } from 'vue-i18n'
import NavigationMenu from './components/NavigationMenu.vue'
import ToastHost from './components/ui/ToastHost.vue'
import ConfirmHost from './components/ui/ConfirmHost.vue'
import { isAuthenticated, currentUser } from './services/session.js'
import { refreshPendingRequests } from './services/social.js'
import EmailBanner from './components/EmailBanner.vue'
import OfflineBanner from './components/OfflineBanner.vue'
import UpdateRequired from './components/UpdateRequired.vue'
import { updateRequired } from './services/appUpdate.js'
import TabBar from './components/TabBar.vue'
import TermsUpdateDialog from './components/legal/TermsUpdateDialog.vue'
import { useIsPhone } from './composables/useIsPhone.js'
import { openedPost } from './services/posts.js'
import { finishedBook, openedStory } from './services/story.js'

const FinishedSheet = defineAsyncComponent(() => import('./components/share/FinishedSheet.vue'))
const StorySheet = defineAsyncComponent(() => import('./components/share/StorySheet.vue'))
const PostSheet = defineAsyncComponent(() => import('./components/community/PostSheet.vue'))

const route = useRoute()
const { t } = useI18n()
const phone = useIsPhone()

// Cada janela carrega na primeira vez que alguém abre
function usedOnce(source) {
  const used = ref(false)
  watch(source, value => { if (value) used.value = true })
  return used
}
const postSheetUsed = usedOnce(openedPost)
const finishedUsed = usedOnce(finishedBook)
const storyUsed = usedOnce(openedStory)

// Menu só para quem está logado e fora das telas cheias (login, cadastro,
// biblioteca pública). Privacidade e 404 mostram o menu se houver sessão.
const showNavigation = computed(() => {
  if (route.meta.standalone) return false
  if (route.meta.public) return isAuthenticated.value
  return Boolean(route.meta.requiresAuth)
})

// As quatro abas ficam na memória: voltar a uma delas mostra na hora o que já
// estava na tela e atualiza por trás (composables/useKeptScreen.js). Sem
// sessão a lista esvazia e o KeepAlive descarta as telas da conta que saiu.
const TAB_VIEWS = ['Root', 'Library', 'Community', 'Dashboard']
const keptScreens = computed(() => (isAuthenticated.value ? TAB_VIEWS : []))
// Virou o ano com o app aberto: as telas guardadas recomeçam no ano novo
const calendarYear = ref(new Date().getFullYear())
watch(() => route.path, () => { calendarYear.value = new Date().getFullYear() })

// Selo da Comunidade (barra de abas, menu lateral, Início): confere os
// pedidos ao trocar de tela (no máximo 1×/min, services/social.js)
watch(() => route.path, () => {
  if (showNavigation.value && currentUser.value) refreshPendingRequests()
}, { immediate: true })

// Versão nova dos termos: pede o aceite em qualquer tela com o menu, menos
// nas páginas dos termos (para ler antes) e em Conta (para quem não concorda
// baixar os dados e excluir a conta)
const LEGAL_PAGES = ['terms', 'privacy', 'license', 'settings']
const needsTerms = computed(() => showNavigation.value &&
  currentUser.value?.terms?.accepted === false &&
  !LEGAL_PAGES.includes(route.name))
</script>

<style>
body {
  margin: 0;
  padding: 0;
  font-family: var(--font-family);
  background-color: var(--bg-app);
}

.app-layout {
  display: flex;
  min-height: 100vh;
  min-height: 100svh;
  width: 100%;
  flex-direction: row;
}

.main-content {
  flex: 1;
  min-width: 0;
  min-height: 100vh;
  min-height: 100svh;
  display: flex;
  flex-direction: column;
}

/* A tela (raiz do router-view) ocupa o que sobra da altura, já sem o espaço
   da barra de abas. Com min-height próprio de 100dvh ela somava esse espaço
   e toda tela curta rolava ~106 px no vazio. svh, não dvh: a altura não muda
   quando a barra do navegador recolhe no meio da rolagem. */
.main-content > :last-child {
  flex: 1 0 auto;
}

/* Celular: espaço embaixo para a barra de abas (some junto com ela) */
html.has-tab-bar .main-content {
  padding-bottom: var(--tab-bar-height);
}

html.has-tab-bar.tab-bar-hidden .main-content {
  padding-bottom: 0;
}

@media (max-width: 1023.98px) {
  .app-layout {
    flex-direction: column;
  }

  .main-content {
    width: 100%;
  }
}
</style>
