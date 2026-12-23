<template>
  <!-- Filtro de escolha única em cápsulas, com a quantidade ao lado do nome -->
  <div
    class="filter-pills h-scroll-phone"
    role="group"
    :aria-label="label"
  >
    <button
      v-for="option in options"
      :key="option.value"
      type="button"
      class="filter-pill"
      :aria-pressed="modelValue === option.value"
      data-press
      @click="emit('update:modelValue', option.value)"
    >
      {{ option.label }}
      <span
        v-if="option.count != null"
        class="filter-count"
      >{{ option.count }}</span>
    </button>
  </div>
</template>

<script setup>
/**
 *   <FilterPills v-model="status" :label="t('…')" :options="[{ value, label, count? }]" />
 * No celular a fileira rola para o lado até a borda da tela (--page-pad-x).
 */
defineProps({
  modelValue: { type: String, required: true },
  options: { type: Array, required: true },
  label: { type: String, required: true }
})
const emit = defineEmits(['update:modelValue'])
</script>

<style scoped>
.filter-pills {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
}

.filter-pill {
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: var(--space-2);
  min-height: 40px;
  padding: 0 var(--space-4);
  border: none;
  border-radius: var(--radius-pill);
  background: var(--bg-panel);
  color: var(--text-primary);
  font: inherit;
  font-size: var(--fs-subhead);
  white-space: nowrap;
  cursor: pointer;
}

.filter-pill:hover {
  background: var(--bg-hover);
}

.filter-pill[aria-pressed='true'] {
  background: var(--text-primary);
  color: var(--bg-app);
  font-weight: 600;
}

.filter-count {
  opacity: 0.75;
  font-size: var(--fs-footnote);
  font-variant-numeric: tabular-nums;
}

.filter-pill:focus-visible {
  outline: var(--focus-ring);
  outline-offset: var(--focus-offset);
}

@media (pointer: coarse) {
  .filter-pill {
    min-height: 44px;
  }
}

@media (max-width: 639.98px) {
  .filter-pills {
    flex-wrap: nowrap;
    margin: 0 calc(-1 * var(--page-pad-x));
    padding: 0 var(--page-pad-x);
    scroll-padding-inline: var(--page-pad-x);
  }

  /* Quatro cápsulas com número cabem em 393 px */
  .filter-pill {
    gap: 5px;
    padding: 0 11px;
  }
}
</style>
