<template>
  <!-- Botão flutuante de vidro (HIG): círculo de 44 px só com ícone, ou
       cápsula com texto ("Editar", "2026 ⌄"). Vira link com `to`. -->
  <component
    :is="to ? RouterLink : 'button'"
    :to="to || undefined"
    :type="to ? undefined : 'button'"
    class="glass-button"
    :class="{ 'is-round': !label }"
    :aria-label="ariaLabel || undefined"
    data-press
  >
    <i
      v-if="icon"
      :class="icon"
      class="glass-icon"
      aria-hidden="true"
    ></i>
    <span
      v-if="label"
      class="glass-label"
    >{{ label }}</span>
    <slot />
    <i
      v-if="chevron"
      class="pi pi-chevron-down glass-chevron"
      aria-hidden="true"
    ></i>
  </component>
</template>

<script setup>
import { RouterLink } from 'vue-router'

/**
 * Uso:
 *   <GlassButton icon="pi pi-chevron-left" :aria-label="t('common.back')" @click="…" />
 *   <GlassButton :label="t('bookDialog.edit')" @click="…" />
 *   <GlassButton label="2026" chevron aria-haspopup="menu" @click="menu.toggle($event)" />
 * Só com ícone, o aria-label é obrigatório.
 */
defineProps({
  icon: { type: String, default: '' },
  label: { type: String, default: '' },
  ariaLabel: { type: String, default: '' },
  // Seta para baixo depois do texto (abre um menu)
  chevron: { type: Boolean, default: false },
  to: { type: [String, Object], default: null }
})
</script>

<style>
/* Sem scoped: telas posicionam o botão (ex.: sobre a capa do livro) */
.glass-button {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  gap: var(--space-1);
  min-width: 44px;
  height: 44px;
  padding: 0 var(--space-4);
  border: 0.5px solid var(--glass-border);
  border-radius: var(--radius-pill);
  background: var(--glass-bg);
  -webkit-backdrop-filter: blur(20px) saturate(180%);
  backdrop-filter: blur(20px) saturate(180%);
  box-shadow: var(--glass-shadow);
  color: var(--text-primary);
  font: inherit;
  font-size: var(--fs-body);
  font-weight: 500;
  text-decoration: none;
  white-space: nowrap;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
}

.glass-button.is-round {
  width: 44px;
  padding: 0;
}

.glass-icon {
  font-size: 1.05rem;
}

.glass-chevron {
  font-size: 0.7rem;
}

.glass-button:hover {
  background: color-mix(in srgb, var(--glass-bg) 80%, var(--bg-hover));
}

.glass-button:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.glass-button:focus-visible {
  outline: var(--focus-ring);
  outline-offset: var(--focus-offset);
}
</style>
