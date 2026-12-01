<template>
  <!-- Lista agrupada (HIG): card de raio 14 com linhas GroupedRow, cabeçalho
       opcional de 13 px em cima e nota de rodapé embaixo. Com `title` vira
       uma seção com nome (aria-labelledby). -->
  <section
    v-if="title"
    :id="anchor || undefined"
    class="grouped"
    :aria-labelledby="titleId"
    :tabindex="anchor ? -1 : undefined"
  >
    <h2
      :id="titleId"
      :class="hiddenTitle ? 'sr-only' : 'group-header'"
    >{{ title }}</h2>
    <slot name="before" />
    <div class="grouped-list">
      <slot />
    </div>
    <p
      v-if="footer"
      class="grouped-footer"
    >{{ footer }}</p>
    <slot name="after" />
  </section>
  <div
    v-else
    class="grouped"
  >
    <div class="grouped-list">
      <slot />
    </div>
    <p
      v-if="footer"
      class="grouped-footer"
    >{{ footer }}</p>
    <slot name="after" />
  </div>
</template>

<script setup>
import { useId } from 'vue'

/**
 * Uso:
 *   <GroupedList :title="t('settings.profile')">
 *     <GroupedRow :label="…" icon="pi pi-at" tone="blue" :value="…" @click="…" />
 *   </GroupedList>
 * Slots: padrão (linhas), before (entre o título e o card), after (depois,
 * ex.: folhas). `hiddenTitle` deixa o nome só para leitor de tela.
 */
const props = defineProps({
  title: { type: String, default: '' },
  titleId: { type: String, default: '' },
  anchor: { type: String, default: '' },
  hiddenTitle: { type: Boolean, default: false },
  footer: { type: String, default: '' }
})

const autoId = useId()
const titleId = props.titleId || `grouped-${autoId}`
</script>

<style>
.grouped {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  min-width: 0;
}

.grouped:focus {
  outline: none;
}

/* Sem borda: o card branco (ou #1c1c1e) sobre o fundo agrupado já separa */
.grouped-list {
  overflow: hidden;
  border-radius: var(--radius-group);
  background: var(--bg-panel);
}

.grouped-footer {
  margin: 0;
  padding: 0 var(--space-4);
  color: var(--text-secondary);
  font-size: var(--fs-footnote);
  line-height: 1.4;
}
</style>
