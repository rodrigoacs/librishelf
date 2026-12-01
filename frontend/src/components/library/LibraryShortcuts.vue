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
      :key="item.name"
      :to="{ name: item.name }"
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

/** Contagens: null ainda não chegou (o número não aparece). */
const props = defineProps({
  lists: { type: Number, default: null },
  authors: { type: Number, default: null },
  publishers: { type: Number, default: null },
  tags: { type: Number, default: null },
  loans: { type: Number, default: null }
})

const { t } = useI18n()

// Mesmos ícones do menu lateral (NavLinks)
const items = computed(() => [
  { name: 'lists', icon: 'pi pi-list', label: t('menu.lists'), count: props.lists },
  { name: 'authors', icon: 'pi pi-users', label: t('menu.authors'), count: props.authors },
  { name: 'publishers', icon: 'pi pi-building', label: t('menu.publishers'), count: props.publishers },
  { name: 'tags', icon: 'pi pi-tags', label: t('menu.categories'), count: props.tags },
  { name: 'loans', icon: 'pi pi-arrow-up-right', label: t('menu.loans'), count: props.loans }
])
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
