<template>
  <!-- Barra do topo no tablet (640 a 1023 px): ☰ e o logo no centro. No
       celular não existe (a navegação é a barra de abas). -->
  <header class="mobile-header">
    <AppButton
      ref="menuButton"
      icon="pi pi-bars"
      class="btn-text menu-btn"
      :aria-label="t('menu.openMenu')"
      :aria-expanded="drawerOpen"
      aria-controls="app-sidebar"
      @click="drawerOpen = true"
    />
    <div class="mobile-logo-wrapper">
      <img
        src="/favicon.svg"
        alt=""
        width="30"
        height="30"
      />
      <BrandWordmark class="logo-text" />
    </div>
    <!-- Contrapeso do botão do menu, para o logo ficar no centro -->
    <div
      class="header-spacer"
      aria-hidden="true"
    ></div>
  </header>
</template>

<script setup>
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import AppButton from '../ui/AppButton.vue'
import BrandWordmark from '../BrandWordmark.vue'
import { drawerOpen } from '../../services/appNav.js'

const { t } = useI18n()

const menuButton = ref(null)

defineExpose({
  /** Foco no ☰ ao fechar a gaveta */
  focusMenuButton() {
    menuButton.value?.$el?.focus()
  }
})
</script>

<style scoped>
.header-spacer {
  width: 40px;
  flex-shrink: 0;
}

.mobile-header {
  display: none;
}

@media (max-width: 1023.98px) {
  .mobile-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: var(--space-3) var(--space-4);
    background-color: var(--bg-app);
    height: 60px;
  }

  .menu-btn.btn {
    --btn-fg: var(--text-primary);
    padding: 0;
    width: 40px;
  }

  .mobile-logo-wrapper {
    display: flex;
    align-items: center;
    gap: var(--space-2);
  }

  .mobile-header .logo-text {
    font-size: var(--fs-lg);
  }
}
</style>
