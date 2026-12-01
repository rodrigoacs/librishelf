<template>
  <div class="navigation-container">

    <MobileHeader ref="appBar" />

    <Transition name="fade">
      <div
        v-if="mobileMenuOpen"
        class="mobile-overlay"
        @click="mobileMenuOpen = false"
      ></div>
    </Transition>

    <aside
      id="app-sidebar"
      class="sidebar"
      :class="{ 'sidebar-mobile-open': mobileMenuOpen }"
    >

      <div class="sidebar-header">
        <div class="logo-wrapper">
          <img
            src="/favicon.svg"
            alt=""
            width="40"
            height="40"
          />
          <BrandWordmark class="logo-text" />
        </div>
        <button
          ref="closeButton"
          type="button"
          class="close-sidebar-btn"
          :aria-label="t('menu.closeMenu')"
          @click="mobileMenuOpen = false"
        >
          <i
            class="pi pi-times"
            aria-hidden="true"
          ></i>
        </button>
      </div>

      <NavLinks @navigate="goTo" />
      <SidebarFooter />
    </aside>

  </div>
</template>

<script setup>
import { ref, watch, nextTick, onBeforeUnmount } from 'vue'
import { useRoute } from 'vue-router'
import { useI18n } from 'vue-i18n'
import BrandWordmark from './BrandWordmark.vue'
import MobileHeader from './nav/MobileHeader.vue'
import NavLinks from './nav/NavLinks.vue'
import SidebarFooter from './nav/SidebarFooter.vue'
import { drawerOpen } from '../services/appNav.js'

/**
 * Menu do app no computador e no tablet: lateral fixa a partir de 1024 px;
 * abaixo disso, a barra do topo (MobileHeader) com o ☰ e a gaveta. No
 * celular não aparece: a navegação é a barra de abas (TabBar) e a Conta.
 * Este arquivo cuida da gaveta: abrir e fechar e o foco. As seções ficam em
 * components/nav/.
 */
const route = useRoute()
const { t } = useI18n()

const mobileMenuOpen = drawerOpen
const appBar = ref(null)
const closeButton = ref(null)

// Gaveta aberta: trava a rolagem da página, leva o foco para dentro e
// devolve ao ☰ ao fechar (teclado e leitor de tela). O resto da tela fica
// inert (o Tab não sai do menu) e o Esc fecha de qualquer lugar.
function outsideMenu() {
  return [document.getElementById('main-content'), appBar.value?.$el, document.querySelector('.skip-link')].filter(Boolean)
}

function setInert(on) {
  for (const el of outsideMenu()) {
    if (on) el.setAttribute('inert', '')
    else el.removeAttribute('inert')
  }
}

function onDocumentKeydown(event) {
  if (event.key !== 'Escape' || event.defaultPrevented) return
  // Uma janela aberta por cima do menu (confirmação) tem a vez
  if (document.querySelector('dialog[open]')) return
  mobileMenuOpen.value = false
}

watch(mobileMenuOpen, async (open) => {
  document.body.style.overflow = open ? 'hidden' : ''
  setInert(open)
  if (open) document.addEventListener('keydown', onDocumentKeydown)
  else document.removeEventListener('keydown', onDocumentKeydown)
  await nextTick()
  if (open) closeButton.value?.focus()
  else if (!document.activeElement || document.activeElement === document.body || document.activeElement.closest?.('#app-sidebar')) {
    appBar.value?.focusMenuButton()
  }
})

onBeforeUnmount(() => {
  document.body.style.overflow = ''
  mobileMenuOpen.value = false
  setInert(false)
  document.removeEventListener('keydown', onDocumentKeydown)
})

// Trocou de tela: a gaveta fecha
watch(() => route.path, () => { mobileMenuOpen.value = false })

// Item do menu: fecha e navega
function goTo(navigate) {
  mobileMenuOpen.value = false
  navigate()
}
</script>

<style scoped>
.navigation-container {
  width: 260px;
  height: 100vh;
  height: 100dvh;
  flex-shrink: 0;
  background-color: var(--bg-panel);
  border-right: 1px solid var(--border-color);
  position: sticky;
  top: 0;
  z-index: 100;
}

.mobile-overlay {
  display: none;
}

.sidebar {
  display: flex;
  flex-direction: column;
  height: 100%;
  width: 100%;
}

.sidebar-header {
  padding: var(--space-7) var(--space-6);
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.logo-wrapper {
  display: flex;
  align-items: center;
  gap: var(--space-3);
}

.logo-text {
  font-size: var(--fs-xl);
}

.close-sidebar-btn {
  display: none;
}

@media (max-width: 1023.98px) {
  .navigation-container {
    width: 100%;
    height: auto;
    position: sticky;
    top: 0;
    border-right: none;
    border-bottom: 1px solid var(--border-color);
    z-index: 200;
  }

  .sidebar {
    position: fixed;
    top: 0;
    left: 0;
    width: 280px;
    height: 100dvh;
    z-index: 1000;
    background-color: var(--bg-panel);
    box-shadow: none;
    transform: translateX(-100%);
    /* Fechado também fica invisível para teclado e leitor de tela; o
       visibility espera a animação terminar antes de esconder. */
    visibility: hidden;
    transition: transform 0.3s cubic-bezier(0.4, 0, 0.2, 1), visibility 0s linear 0.3s;
  }

  .sidebar.sidebar-mobile-open {
    transform: translateX(0);
    visibility: visible;
    transition: transform 0.3s cubic-bezier(0.4, 0, 0.2, 1), visibility 0s;
    box-shadow: 10px 0 30px rgba(0, 0, 0, 0.5);
  }

  .close-sidebar-btn {
    display: flex;
    align-items: center;
    justify-content: center;
    background: var(--bg-hover);
    border: none;
    color: var(--text-primary);
    width: 32px;
    height: 32px;
    border-radius: 50%;
    cursor: pointer;
  }

  .mobile-overlay {
    display: block;
    position: fixed;
    inset: 0;
    background-color: var(--bg-overlay);
    backdrop-filter: blur(4px);
    z-index: 900;
  }
}

.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.3s ease;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}
</style>
