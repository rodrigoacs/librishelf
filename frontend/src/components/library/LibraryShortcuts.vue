<template>
  <!-- Celular: atalhos para as subtelas da Biblioteca, numa fileira que rola
       para o lado. Cápsula branca de 44 px, ícone na cor de destaque e a
       contagem em cinza. -->
  <nav
    class="library-shortcuts"
    :aria-label="t('library.shortcuts')"
  >
    <router-link
      v-for="item in items"
      :key="item.id"
      :to="{ name: item.id }"
      class="shortcut"
      data-press
    >
      <i
        :class="item.icon"
        aria-hidden="true"
      ></i>
      <span class="shortcut-label">{{ item.label }}</span>
      <span
        v-if="item.count != null"
        class="shortcut-count"
      >{{ item.count }}</span>
    </router-link>
  </nav>
</template>

<script setup>
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { LIBRARY_PAGES, destinations } from '../../utils/navigation.js'

/** Contagens: null ainda não chegou (o número não aparece). */
const props = defineProps({
  lists: { type: Number, default: null },
  authors: { type: Number, default: null },
  publishers: { type: Number, default: null },
  tags: { type: Number, default: null },
  loans: { type: Number, default: null }
})

const { t } = useI18n()

const items = computed(() => destinations(
  LIBRARY_PAGES,
  t,
  Object.fromEntries(LIBRARY_PAGES.map(id => [id, { count: props[id] }]))
))
</script>

<style scoped>
.library-shortcuts {
  contain: inline-size;
  display: flex;
  gap: var(--space-2);
  margin: 0 calc(-1 * var(--page-pad-x));
  padding: var(--space-1) var(--page-pad-x);
  overflow-x: auto;
  scroll-padding-inline: var(--page-pad-x);
}

.shortcut {
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: var(--space-2);
  min-height: 44px;
  padding: 0 var(--space-4);
  border-radius: var(--radius-pill);
  background: var(--bg-panel);
  color: var(--text-primary);
  font-size: var(--fs-body);
  text-decoration: none;
  white-space: nowrap;
}

.shortcut .pi {
  color: var(--main-color);
  font-size: 1rem;
}

.shortcut-count {
  color: var(--text-secondary);
  font-variant-numeric: tabular-nums;
}

.shortcut:focus-visible {
  outline: var(--focus-ring);
  outline-offset: -2px;
}
</style>
