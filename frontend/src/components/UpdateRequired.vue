<template>
  <!-- App das lojas abaixo da versão mínima da API (426): cobre tudo -->
  <main class="update-required">
    <EmptyState
      icon="pi pi-refresh"
      :level="1"
      :title="t('appUpdate.title')"
      :text="t('appUpdate.text')"
      :action-label="STORE_URL ? t('appUpdate.action') : ''"
      @action="openStore"
    />
  </main>
</template>

<script setup>
import { useI18n } from 'vue-i18n'
import EmptyState from './ui/EmptyState.vue'
import { STORE_URL } from '../config/app.js'

const { t } = useI18n()

// Endereço de fora: o app abre no navegador do sistema, que passa para a loja
const openStore = () => window.open(STORE_URL, '_blank', 'noopener')
</script>

<style scoped>
.update-required {
  position: fixed;
  inset: 0;
  z-index: 500;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: var(--space-5);
  background: var(--bg-app);
}
</style>
