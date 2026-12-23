<template>
  <!-- Subtelas da Biblioteca: as três mais usadas à vista, o resto em "Mais" -->
  <nav
    class="library-shortcuts"
    :aria-label="t('library.shortcuts')"
  >
    <router-link
      v-for="item in main"
      :key="item.id"
      :to="{ name: item.id }"
      class="link-btn tall shortcut"
    >{{ item.label }}</router-link>
    <MenuButton
      variant="link"
      menu-id="library-pages-menu"
      :label="t('library.morePages')"
      :items="more"
    />
  </nav>
</template>

<script setup>
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import MenuButton from '../ui/MenuButton.vue'
import { LIBRARY_MORE_PAGES, LIBRARY_PAGES, destinations } from '../../utils/navigation.js'

const { t } = useI18n()
const router = useRouter()

const main = computed(() => destinations(LIBRARY_PAGES.filter(id => !LIBRARY_MORE_PAGES.includes(id)), t))
const more = computed(() => destinations(LIBRARY_MORE_PAGES, t)
  .map(({ id, label, icon }) => ({ label, icon, command: () => router.push({ name: id }) })))
</script>

<style scoped>
.library-shortcuts {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  column-gap: var(--space-6);
}

.shortcut {
  text-decoration: none;
}

@media (max-width: 639.98px) {
  .library-shortcuts {
    column-gap: 18px;
  }
}
</style>
