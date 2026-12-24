<template>
  <!-- Retrospectiva em destaque de dezembro a meados de janeiro -->
  <router-link
    v-if="data"
    :to="{ name: 'year', params: { year } }"
    class="home-year"
    data-press
  >
    <span class="year-text">
      <strong class="year-title">{{ t('year.title', { year }) }}</strong>
      <span class="year-note">{{ t('home.yearInvite', { n: data.totals.readings }, data.totals.readings) }}</span>
    </span>
    <span
      class="year-covers"
      aria-hidden="true"
    >
      <BookCover
        v-for="book in data.covers.slice(0, COVERS_SHOWN)"
        :key="book.bookId"
        class="year-cover"
        :book-id="book.bookId"
        :version="book.coverVersion"
        :title="book.title"
        :author="book.authors || ''"
      />
    </span>
    <i
      class="pi pi-chevron-right chevron"
      aria-hidden="true"
    ></i>
  </router-link>
</template>

<script setup>
import { onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import BookCover from '../BookCover.vue'
import api from '../../services/api.js'

/** Sem nenhum livro lido no ano (ou sem resposta da API), não aparece. */
const props = defineProps({
  year: { type: Number, required: true }
})

const COVERS_SHOWN = 3

const { t } = useI18n()
const data = ref(null)

async function load() {
  try {
    const result = await api.getYearInBooks(props.year)
    data.value = result.totals.readings > 0 ? result : null
  } catch {
    // Fica o que já estava na tela (nada, na primeira vez)
  }
}

defineExpose({ load })
onMounted(load)
</script>

<style scoped>
.home-year {
  display: flex;
  align-items: center;
  gap: var(--space-4);
  min-width: 0;
  padding: var(--space-4) var(--space-5);
  border-radius: var(--card-radius);
  background: var(--main-solid);
  color: var(--on-main);
  text-decoration: none;
}

.home-year:focus-visible {
  outline: var(--focus-ring);
  outline-offset: var(--focus-offset);
}

.year-text {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: var(--space-1);
  min-width: 0;
}

.year-title {
  font-family: var(--font-display);
  font-size: var(--fs-title2);
  font-weight: 700;
  line-height: 1.2;
}

.year-note {
  font-size: var(--fs-subhead);
  line-height: 1.4;
}

.year-covers {
  display: flex;
  flex: none;
}

.year-cover {
  width: 3rem;
  box-shadow: var(--shadow-2);
}

.year-cover + .year-cover {
  margin-left: -1.5rem;
}

.year-cover :deep(.title) {
  font-size: 0;
}

.chevron {
  font-size: var(--fs-footnote);
}

@media (max-width: 639.98px) {
  .home-year {
    gap: var(--space-3);
    padding: var(--space-4);
  }
}
</style>
