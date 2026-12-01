<template>
  <!-- Celular: barra flutuante de vidro com Início, Biblioteca, Comunidade e
       Painel, e o botão redondo de adicionar livro à direita (o único "+" do
       app). Fica visível em subtelas e no livro aberto; some com o teclado,
       a seleção em lote e atrás de janela modal. -->
  <div
    class="tab-dock"
    :class="{ hidden: tabBarHidden }"
    data-keep-active
    :inert="tabBarHidden ? true : undefined"
  >
    <nav
      class="tab-bar"
      :aria-label="t('menu.tabsLabel')"
    >
      <router-link
        v-for="tab in tabs"
        :key="tab.id"
        v-slot="{ href, navigate }"
        :to="tab.to"
        custom
      >
        <a
          :href="href"
          class="tab"
          :class="[`tab-${tab.id}`, { active: current === tab.id }]"
          :aria-current="current === tab.id ? 'page' : undefined"
          data-press
          @click="event => onTab(event, tab, navigate)"
        >
          <span class="tab-icon">
            <TabIcon
              :name="tab.id"
              :filled="current === tab.id"
            />
            <span
              v-if="tab.badge"
              class="tab-badge"
              aria-hidden="true"
            >{{ tab.badge > 99 ? '99+' : tab.badge }}</span>
          </span>
          <span class="tab-label">{{ tab.label }}</span>
          <span
            v-if="tab.badge"
            class="sr-only"
          >, {{ t('menu.pending_requests', { n: tab.badge }, tab.badge) }}</span>
        </a>
      </router-link>
    </nav>

    <button
      type="button"
      class="tab-add"
      data-press
      :aria-label="t('home.addBook')"
      @click="addOpen = true"
    >
      <i
        class="pi pi-plus"
        aria-hidden="true"
      ></i>
    </button>
  </div>

  <AddBookDialog
    v-model:visible="addOpen"
    @save="notifyBookCreated"
  />
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watchEffect } from 'vue'
import { useRoute } from 'vue-router'
import { useI18n } from 'vue-i18n'
import AddBookDialog from './AddBookDialog.vue'
import TabIcon from './nav/TabIcon.vue'
import { closeFloating, notifyBookCreated, setTabBarHidden, tabBarHidden } from '../services/appNav.js'
import { requestLibrarySearch } from '../services/librarySearch.js'
import { pendingRequests } from '../services/social.js'
import { activeTab, opensKeyboard } from '../utils/tabs.js'
import { scrollBehavior } from '../utils/motion.js'

const { t } = useI18n()
const route = useRoute()
const addOpen = ref(false)

const current = computed(() => activeTab(route.name))

const tabs = computed(() => [
  { id: 'home', to: '/', label: t('menu.home') },
  { id: 'library', to: '/books', label: t('menu.library') },
  { id: 'community', to: '/community', label: t('menu.community'), badge: pendingRequests.value },
  { id: 'dashboard', to: '/dashboard', label: t('menu.dashboard') }
])

// Tocar de novo na aba aberta: com um livro aberto por cima, fecha o livro;
// numa subtela volta para a raiz da aba; na raiz sobe até o topo (como no
// iOS); na Biblioteca já no topo, foco na busca. Outra aba: navega (a troca
// de tela fecha o livro, com o "Descartar alterações?" se for o caso).
function onTab(event, tab, navigate) {
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
  event.preventDefault()
  if (current.value === tab.id && closeFloating()) return
  const atRoot = route.path === tab.to
  if (current.value === tab.id && atRoot) {
    if (tab.id === 'library' && window.scrollY < 4) requestLibrarySearch()
    else window.scrollTo({ top: 0, behavior: scrollBehavior() })
    return
  }
  navigate()
}

// Teclado aberto (foco num campo de texto fora de janela modal; no livro
// aberto, que não é modal, também conta): a barra sai de cena
function syncKeyboard() {
  const el = document.activeElement
  setTabBarHidden('keyboard', opensKeyboard(el) && !el.closest?.('dialog.app-dialog:not(.is-floating)'))
}

function onFocusOut() {
  // O foco ainda não chegou ao destino no focusout
  requestAnimationFrame(syncKeyboard)
}

onMounted(() => {
  document.addEventListener('focusin', syncKeyboard)
  document.addEventListener('focusout', onFocusOut)
  syncKeyboard()
})

// Espaço reservado embaixo (conteúdo, barras presas no rodapé) segue a barra
watchEffect(() => {
  const root = document.documentElement
  root.classList.add('has-tab-bar')
  root.classList.toggle('tab-bar-hidden', tabBarHidden.value)
})

onBeforeUnmount(() => {
  document.removeEventListener('focusin', syncKeyboard)
  document.removeEventListener('focusout', onFocusOut)
  setTabBarHidden('keyboard', false)
  document.documentElement.classList.remove('has-tab-bar', 'tab-bar-hidden')
})
</script>

<style scoped>
/* Barra (cápsula) + botão redondo, flutuando acima do fim da tela. Vidro só
   aqui e nos GlassButton: nunca no conteúdo. O view-transition-name fica em
   cada peça, não no .tab-dock: no pai ele vira "raiz de backdrop" e o
   backdrop-filter dos filhos deixa de ver a página atrás.
   https://drafts.fxtf.org/filter-effects-2/#BackdropRoot */
.tab-dock {
  position: fixed;
  right: calc(16px + var(--safe-right, 0px));
  bottom: var(--tab-dock-bottom);
  left: calc(16px + var(--safe-left, 0px));
  z-index: 140;
  display: flex;
  align-items: center;
  gap: 8px;
  pointer-events: none;
  transition: transform var(--dur-medium) var(--ease-enter), opacity var(--dur-medium) linear;
}

.tab-dock.hidden {
  opacity: 0;
  transform: translate3d(0, calc(100% + var(--tab-dock-bottom)), 0);
  transition: transform var(--dur-short) var(--ease-exit), opacity var(--dur-short) linear;
}

.tab-bar,
.tab-add {
  pointer-events: auto;
}

.tab-bar {
  display: grid;
  flex: 1;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  align-items: stretch;
  min-width: 0;
  height: 64px;
  padding: 3px;
  view-transition-name: tab-bar;
  border: 0.5px solid var(--glass-border);
  border-radius: var(--radius-pill);
  background: var(--glass-bar-bg);
  -webkit-backdrop-filter: blur(24px) saturate(180%);
  backdrop-filter: blur(24px) saturate(180%);
  box-shadow: var(--glass-bar-shadow);
  box-sizing: border-box;
}

/* A aba toda é a pílula: acesa = tingido da cor de destaque */
.tab {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  min-width: 0;
  padding: 0;
  border-radius: var(--radius-pill);
  color: var(--text-primary);
  text-decoration: none;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
}

.tab::before {
  content: '';
  position: absolute;
  inset: 0;
  border-radius: inherit;
  background: rgba(var(--main-color-rgb), 0.12);
  opacity: 0;
  transform: scale(0.85);
  transition: transform var(--dur-short) var(--ease-exit), opacity var(--dur-short) linear;
}

.tab.active::before {
  opacity: 1;
  transform: none;
  transition: transform var(--dur-spring) var(--ease-spring), opacity var(--dur-short) linear;
}

.tab.active {
  color: color-mix(in srgb, var(--main-color) var(--tint-text), var(--text-primary));
}

.tab-icon {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 26px;
}

.tab-label {
  position: relative;
  max-width: 100%;
  overflow: hidden;
  font-size: var(--fs-2xs);
  font-weight: 600;
  line-height: 1.2;
  letter-spacing: -0.015em;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.tab:focus-visible,
.tab-add:focus-visible {
  outline: var(--focus-ring);
  outline-offset: -2px;
}

.tab-add:focus-visible {
  outline-offset: 3px;
}

.tab-badge {
  position: absolute;
  top: -6px;
  left: calc(50% + 4px);
  min-width: 20px;
  height: 20px;
  padding: 0 5px;
  border-radius: var(--radius-pill);
  background: var(--badge);
  color: #ffffff;
  font-size: var(--fs-2xs);
  font-weight: 700;
  line-height: 20px;
  text-align: center;
  box-sizing: border-box;
}

/* Adicionar: círculo de 64 px na cor de destaque, ao lado da barra */
.tab-add {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 64px;
  height: 64px;
  padding: 0;
  border: none;
  border-radius: 50%;
  background: var(--main-solid);
  color: var(--on-main);
  box-shadow: 0 6px 20px rgba(var(--main-solid-rgb), 0.35);
  view-transition-name: tab-add;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
}

.tab-add .pi {
  font-size: 1.5rem;
}

/* Telas estreitas (320 px): rótulos menores para "Comunidade" caber */
@media (max-width: 359.98px) {
  .tab-dock {
    right: 10px;
    left: 10px;
    gap: 6px;
  }

  .tab-label {
    font-size: 0.625rem;
    letter-spacing: -0.01em;
  }
}

@media (prefers-reduced-motion: reduce) {
  .tab-dock,
  .tab-dock.hidden,
  .tab::before,
  .tab.active::before {
    transition: none;
  }
}
</style>


