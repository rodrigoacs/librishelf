<template>
  <div class="landing-shelves">
    <LandingShelf
      :books="TRENDING_BOOKS"
      :label="t('landing.shelf.trending')"
      :lent-at="3"
      eager
      @status="message = $event"
    />
    <LandingShelf
      :books="CLASSIC_BOOKS"
      :label="t('landing.shelf.classics')"
      @status="message = $event"
    />
    <p
      class="hint"
      role="status"
    >{{ message || t('landing.shelf.hint') }}</p>
  </div>
</template>

<script setup>
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { CLASSIC_BOOKS, TRENDING_BOOKS } from './shelfBooks.js'
import LandingShelf from './LandingShelf.vue'

/** Estante do herói: os livros do momento em cima, os clássicos embaixo. */
const { t } = useI18n()
const message = ref('')
</script>

<style scoped>
.hint {
  margin: var(--space-3) 0 0;
  padding: 0 var(--edge, var(--page-pad-x));
  color: var(--text-secondary);
  font-size: var(--fs-subhead);
}

/* No largo a estante fica na largura do conteúdo */
@media (min-width: 1024px) {
  .landing-shelves {
    margin-inline: var(--edge, 0px);
  }

  .hint {
    padding: 0;
  }
}
</style>
