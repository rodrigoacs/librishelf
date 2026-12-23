<template>
  <!-- Moldura dos formulários de livro: título e botões fora da área que
       rola, para salvar ficar sempre à vista -->
  <form
    class="book-form"
    novalidate
    :aria-labelledby="headingId"
  >
    <header class="form-header">
      <h2 :id="headingId">{{ title }}</h2>
      <p v-if="subtitle">{{ subtitle }}</p>
      <slot name="header" />
    </header>
    <slot />
    <footer class="form-footer">
      <slot name="footer" />
    </footer>
  </form>
</template>

<script setup>
defineProps({
  headingId: { type: String, required: true },
  title: { type: String, required: true },
  subtitle: { type: String, default: '' }
})
</script>

<style scoped>
.book-form {
  display: flex;
  flex-direction: column;
  min-height: 0;
  height: 100%;
  max-height: inherit;
}

/* Espaço à direita para o X do canto */
.form-header {
  flex-shrink: 0;
  padding: var(--space-6) 4rem var(--space-4) var(--space-7);
  border-bottom: 1px solid var(--border-color);
}

.form-header h2 {
  font-family: var(--font-display);
  font-size: var(--fs-2xl);
  font-weight: 700;
  margin: 0;
  line-height: 1.15;
  color: var(--text-primary);
}

.form-header p {
  margin: var(--space-1) 0 0;
  color: var(--text-secondary);
  font-size: var(--fs-md);
}

.form-footer {
  flex-shrink: 0;
  display: flex;
  justify-content: flex-end;
  gap: var(--space-3);
  padding: var(--space-4) var(--space-7);
  border-top: 1px solid var(--border-color);
  background: var(--bg-panel);
}

.form-footer :deep(.btn-secondary.btn-text) {
  color: var(--text-secondary);
}

/* Título comprido no botão: reticências */
.form-footer :deep(.btn-primary) {
  min-width: 0;
}

.form-footer :deep(.btn-primary .btn-label) {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

@media (max-width: 1023.98px) {
  .form-header {
    padding: var(--space-4) 3.75rem var(--space-3) var(--space-5);
  }

  .form-header h2 {
    font-size: var(--fs-xl);
  }

  .form-header p {
    font-size: var(--fs-sm);
  }

  .form-footer {
    padding: 0.75rem 1.25rem calc(0.75rem + env(safe-area-inset-bottom));
  }

  .form-footer :deep(.btn) {
    white-space: nowrap;
  }

  .form-footer :deep(.btn-primary) {
    flex: 1;
  }

  .form-footer :deep(.btn-primary .btn-icon) {
    display: none;
  }
}

/* Celular (folha de baixo): o X e o puxar para baixo cancelam, então o
   "Cancelar" sai e o botão de salvar ocupa o rodapé */
@media (max-width: 639.98px) {
  .form-header {
    padding: 0 3.25rem var(--space-3) var(--space-4);
    border-bottom: none;
  }

  .form-header p {
    display: none;
  }

  .form-footer {
    padding: var(--space-3) var(--space-4);
  }

  .form-footer :deep(.btn-text.btn-secondary) {
    display: none;
  }

  .form-footer :deep(.btn-primary) {
    min-height: 48px;
  }
}
</style>
