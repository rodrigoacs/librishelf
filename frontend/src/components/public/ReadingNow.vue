<template>
  <!-- Lendo agora (pacote 33): só leitura, para quem visita -->
  <section
    class="reading-now"
    aria-labelledby="public-reading-title"
  >
    <h2
      id="public-reading-title"
      class="section-title sub"
    >{{ t('publicPage.readingNow') }}</h2>
    <ul class="reading-list">
      <li
        v-for="(item, index) in items"
        :key="item.bookId"
        class="stagger-in"
        :style="{ '--i': index }"
      >
        <button
          type="button"
          class="reading-item"
          @click="emit('open', item.bookId)"
        >
          <BookCover
            class="reading-cover"
            aria-hidden="true"
            :book-id="item.bookId"
            :version="item.coverVersion"
            :title="item.title"
            :author="item.authors || ''"
          />
          <span class="reading-text">
            <span class="reading-title">{{ item.title }}</span>
            <span
              v-if="percentOf(item) !== null"
              class="reading-progress"
            >
              <ProgressBar
                :value="percentOf(item)"
                size="xs"
              />
              <span class="sr-only">{{ progressLabel(item) }}</span>
            </span>
            <span
              v-if="item.authors"
              class="reading-author"
            >{{ item.authors }}</span>
          </span>
        </button>
      </li>
    </ul>
  </section>
</template>

<script setup>
import ProgressBar from '../ui/ProgressBar.vue'
import { useI18n } from 'vue-i18n'
import BookCover from '../BookCover.vue'

defineProps({
  items: { type: Array, default: () => [] }
})
const emit = defineEmits(['open'])
const { t } = useI18n()

function percentOf(item) {
  if (Number.isFinite(item.progressPercent)) return item.progressPercent
  if (item.currentPage && item.pageCount) return Math.min(100, Math.round((item.currentPage / item.pageCount) * 100))
  return null
}

function progressLabel(item) {
  if (item.currentPage && item.pageCount) return t('publicPage.progressPages', { page: item.currentPage, total: item.pageCount })
  return t('publicPage.progressPercent', { n: percentOf(item) })
}
</script>

<style scoped>
.reading-now {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}

.section-title {
  margin: 0;
}

.reading-list {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 18rem), 21rem));
  gap: var(--space-3);
  margin: 0;
  padding: 0;
  list-style: none;
}

.reading-item {
  display: grid;
  grid-template-columns: 3rem minmax(0, 1fr);
  align-items: center;
  gap: var(--space-3);
  width: 100%;
  padding: var(--space-3);
  border: none;
  border-radius: var(--card-radius);
  background: var(--bg-panel);
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
}

.reading-item:focus-visible {
  outline: var(--focus-ring);
  outline-offset: var(--focus-offset);
}

.reading-item:hover {
  background: var(--bg-hover);
}

.reading-cover {
  width: 3rem;
  border-radius: var(--radius-sm);
}

.reading-text {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
  min-width: 0;
}

.reading-title {
  overflow: hidden;
  color: var(--text-primary);
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.reading-author {
  overflow: hidden;
  color: var(--text-secondary);
  font-size: var(--fs-sm);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.reading-progress {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
  margin-top: var(--space-1);
}

.reading-progress {
  --bar-track: var(--border-color);
  --bar-fill: var(--main-color);
}

/* Celular: dois por linha, só capa, título e a barra */
@media (max-width: 639.98px) {
  .reading-list {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .reading-author {
    display: none;
  }
}
</style>
