<template>
  <!-- Marca das páginas públicas (sem menu): a mesma do menu do app.
       Slot à direita para ações. Quem está na própria conta chegou aqui pelo
       app, e estas telas não têm menu nem barra de abas: o voltar é este. -->
  <header class="public-bar">
    <AppButton
      v-if="currentUser"
      :label="t('common.back')"
      icon="pi pi-chevron-left"
      class="btn-text btn-secondary btn-sm public-bar-back"
      @click="goBack"
    />
    <router-link
      to="/"
      class="public-bar-brand"
    >
      <img
        src="/favicon.svg"
        alt=""
        width="24"
        height="24"
      />
      <BrandWordmark />
    </router-link>
    <slot></slot>
  </header>
</template>

<script setup>
import { useI18n } from 'vue-i18n'
import AppButton from './ui/AppButton.vue'
import BrandWordmark from './BrandWordmark.vue'
import { useGoBack } from '../composables/useGoBack.js'
import { currentUser } from '../services/session.js'

const { t } = useI18n()
const goBack = useGoBack()
</script>

<style scoped>
/* Posição e borda em main.css (.page > .public-bar) */
.public-bar-brand {
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
  margin-right: auto;
  font-size: var(--fs-lg);
  text-decoration: none;
}

/* O texto do botão alinha com o conteúdo da página */
.public-bar-back {
  margin-left: calc(-1 * var(--space-3));
}

.public-bar-brand:focus-visible {
  outline: var(--focus-ring);
  outline-offset: var(--focus-offset);
  border-radius: var(--radius-sm);
}
</style>
