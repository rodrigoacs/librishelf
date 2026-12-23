<template>
  <!-- As outras leituras em andamento no celular: uma linha que abre o livro -->
  <li>
    <button
      type="button"
      class="reading-row"
      data-press
      @click="dialogOpen = true"
    >
      <BookCover
        class="row-cover"
        aria-hidden="true"
        :book-id="book.book_id"
        :version="book.cover_version"
        :title="book.title"
        :author="book.authors"
      />
      <span class="row-text">
        <strong>{{ book.title }}</strong>
        <ProgressBar
          :value="percent ?? 0"
          size="sm"
        />
      </span>
      <span
        v-if="percent !== null"
        class="row-percent"
      >{{ percent }}%</span>
      <i
        class="pi pi-chevron-right chevron"
        aria-hidden="true"
      ></i>
    </button>

    <BookDialog
      v-if="dialogOpen"
      v-model="dialogOpen"
      :book-id="book.book_id"
      :cover-version="book.cover_version"
      :preview="book"
      @updated="onUpdated"
      @deleted="emit('updated')"
    />
  </li>
</template>

<script setup>
import { computed } from 'vue'
import BookCover from '../BookCover.vue'
import BookDialog from '../BookDialog.vue'
import ProgressBar from '../ui/ProgressBar.vue'
import { useBookOverlay } from '../../composables/useBookOverlay.js'
import { readingPercent } from '../../utils/readingProgress.js'

const props = defineProps({
  book: { type: Object, required: true }
})
const emit = defineEmits(['updated'])

const { dialogOpen, onUpdated } = useBookOverlay(() => emit('updated'))
const percent = computed(() => readingPercent({
  percent: props.book.progress_percent,
  page: props.book.current_page,
  total: props.book.page_count
}))
</script>

<style scoped>
.reading-row {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  width: 100%;
  padding: var(--space-3) var(--space-4);
  border: none;
  border-radius: var(--card-radius);
  background: var(--bg-panel);
  color: var(--text-primary);
  font: inherit;
  text-align: left;
  cursor: pointer;
}

.reading-row:focus-visible {
  outline: var(--focus-ring);
  outline-offset: var(--focus-offset);
}

.row-cover {
  flex: none;
  width: 2.25rem;
}

.row-text {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: var(--space-2);
  min-width: 0;
}

.row-text strong {
  overflow: hidden;
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.row-percent {
  color: var(--text-secondary);
  font-size: var(--fs-sm);
  font-variant-numeric: tabular-nums;
}

.chevron {
  color: var(--text-muted);
  font-size: var(--fs-footnote);
}
</style>
