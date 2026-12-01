<template>
  <!-- Celular: botões de vidro flutuando sobre a faixa da capa. Voltar à
       esquerda; Editar e ⋯ à direita (só para o dono). -->
  <div class="page-bar">
    <GlassButton
      icon="pi pi-chevron-left"
      :aria-label="t('bookDialog.backTo', { name: backLabel })"
      @click="emit('back')"
    />
    <div
      v-if="showActions"
      class="page-bar-actions"
    >
      <GlassButton
        :label="t('bookDialog.editShort')"
        class="action-edit"
        @click="emit('edit')"
      />
      <GlassButton
        icon="pi pi-ellipsis-h"
        :aria-label="t('bookDialog.moreActions')"
        aria-haspopup="menu"
        aria-controls="book-more-menu"
        aria-expanded="false"
        @click="event => emit('more', event)"
      />
    </div>
  </div>
</template>

<script setup>
import { useI18n } from 'vue-i18n'
import GlassButton from '../ui/GlassButton.vue'

/** Barra do livro aberto no celular: voltar (para a tela de origem) e as ações. */
defineProps({
  backLabel: { type: String, required: true },
  showActions: { type: Boolean, default: false }
})
const emit = defineEmits(['back', 'edit', 'more'])
const { t } = useI18n()
</script>

<style scoped>
/* Por cima do conteúdo que rola (a faixa da capa passa por baixo); só os
   botões recebem o toque */
.page-bar {
  position: absolute;
  top: 0;
  right: 0;
  left: 0;
  z-index: 3;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-2);
  padding: calc(var(--safe-top, 0px) + var(--space-2)) var(--space-4) 0;
  pointer-events: none;
}

.page-bar > *,
.page-bar-actions > * {
  pointer-events: auto;
}

.page-bar-actions {
  display: flex;
  gap: var(--space-2);
}
</style>
