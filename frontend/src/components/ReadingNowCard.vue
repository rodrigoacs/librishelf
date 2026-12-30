<template>
  <article class="reading-card">
    <button
      type="button"
      class="cover-btn"
      @click="dialogOpen = true"
    >
      <!-- Nome do botão em texto para leitor de tela; a capa (imagem ou gerada,
           com título e autor escritos) fica fora dele -->
      <span class="sr-only">{{ t('home.openBook', { title: book.title }) }}</span>
      <BookCover
        aria-hidden="true"
        :book-id="book.book_id"
        :version="book.cover_version"
        :title="book.title"
        :author="book.authors"
      />
    </button>

    <div class="reading-info">
      <h3 class="reading-title">
        <button
          type="button"
          class="title-btn"
          @click="dialogOpen = true"
        >{{ book.title }}</button>
      </h3>
      <p class="reading-author">{{ book.authors }}</p>
      <ReadingProgress
        ref="progressRef"
        class="progress"
        :book-id="book.book_id"
        :title="book.title"
        :page-count="progress.pageCount"
        :current-page="progress.currentPage"
        :progress-percent="progress.percent"
        compact
        :own-button="false"
        @saved="onProgressSaved"
        @closed="focusUpdate"
      />
    </div>

    <div
      v-if="!progressRef?.editing"
      class="reading-actions"
    >
      <AppButton
        ref="updateBtn"
        :label="t('progress.update')"
        :aria-label="t('progress.updateFor', { title: book.title })"
        class="btn-primary update-btn"
        @click="progressRef?.startEditing()"
      />
      <AppButton
        :label="t('home.finished')"
        class="btn-text"
        :loading="saving"
        @click="finish"
      />
    </div>

    <BookDialog
      v-if="dialogOpen"
      :model-value="dialogOpen"
      :book-id="book.book_id"
      :cover-version="book.cover_version"
      :preview="book"
      @update:model-value="dialogOpen = $event"
      @updated="onUpdated"
      @deleted="emit('updated')"
    />
  </article>
</template>

<script setup>
import { ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import AppButton from './ui/AppButton.vue'
import { useToast } from '../services/toast.js'
import api from '../services/api.js'
import BookCover from './BookCover.vue'
import BookDialog from './BookDialog.vue'
import ReadingProgress from './book/ReadingProgress.vue'
import { useBookOverlay } from '../composables/useBookOverlay.js'
import { toApiDate } from '../utils/dates.js'
import { focusNext } from '../utils/focusNext.js'
import { openFinished } from '../services/story.js'

/** Livro em "Lendo agora" no Início: capa, progresso, "Atualizar página" e "Terminei". */
const props = defineProps({
  book: { type: Object, required: true }
})

const emit = defineEmits(['updated'])
const { t } = useI18n()
const toast = useToast()

const { dialogOpen, onUpdated } = useBookOverlay(() => emit('updated'))
const progressRef = ref(null)
const updateBtn = ref(null)
// "Atualizar" volta quando a edição fecha: o foco vai com ele
const focusUpdate = () => focusNext(updateBtn)
const saving = ref(false)

// Progresso atualizado aqui mesmo, sem recarregar o Início
const progress = ref({})
watch(() => props.book, book => {
  progress.value = {
    pageCount: book.page_count ?? null,
    currentPage: book.current_page ?? null,
    percent: book.progress_percent ?? null
  }
}, { immediate: true })

function onProgressSaved({ reading, pageCount }) {
  progress.value = { pageCount, currentPage: reading.currentPage, percent: reading.progressPercent }
}

async function finish() {
  saving.value = true
  try {
    await api.setReadingStatus(props.book.book_id, 'read', toApiDate(new Date()))
    const { book_id: id, title, authors, cover_version: coverVersion, rating } = props.book
    openFinished({ id, title, authors, coverVersion, rating })
    emit('updated')
  } catch (error) {
    toast.add({ severity: 'error', detail: error.message || t('bookDialog.updateFailed'), life: 4000 })
  } finally {
    saving.value = false
  }
}
</script>

<style scoped>
/* Capa, título em serifa, progresso e as ações: atualizar a página é a
   principal (cheia, ocupa a sobra) e "Terminei" fica em texto */
.reading-card {
  display: grid;
  grid-template: 1fr auto / clamp(76px, 24%, 104px) minmax(0, 1fr);
  gap: 2px var(--space-4);
  min-width: 0;
  padding: var(--space-4);
  border-radius: var(--card-radius);
  background: var(--bg-panel);
}

.cover-btn {
  grid-row: 1 / -1;
  align-self: start;
  padding: 0;
  border: none;
  border-radius: var(--radius-sm);
  background: none;
  box-shadow: var(--shadow-1);
  cursor: pointer;
}

.cover-btn:focus-visible,
.title-btn:focus-visible {
  outline: var(--focus-ring);
  outline-offset: var(--focus-offset);
}

.reading-info {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.reading-title {
  margin: 0;
  font-family: var(--font-display);
  font-size: var(--fs-lg);
  font-weight: 700;
  line-height: 1.25;
}

.title-btn {
  display: -webkit-box;
  padding: 0;
  overflow: hidden;
  border: none;
  background: none;
  color: var(--text-primary);
  font: inherit;
  text-align: left;
  cursor: pointer;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  line-clamp: 2;
}

.title-btn:hover {
  color: var(--main-color);
}

.reading-author {
  margin: 0;
  overflow: hidden;
  color: var(--text-secondary);
  font-size: var(--fs-subhead);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.progress {
  margin-top: var(--space-2);
}

.progress :deep(.label) {
  color: var(--text-secondary);
  font-size: var(--fs-footnote);
}

.reading-actions {
  display: flex;
  grid-column: 2;
  flex-wrap: wrap;
  gap: var(--space-2);
  padding-top: var(--space-3);
}

.reading-actions .btn {
  flex: 1 1 auto;
  min-height: 44px;
  padding-inline: var(--space-3);
  white-space: nowrap;
}

/* Fica com quase toda a sobra; se a letra grande quebrar a linha, "Terminei"
   ocupa a de baixo inteira */
.reading-actions .update-btn {
  flex-grow: 999;
}

/* Celular: ao lado da capa os dois botões não cabem numa linha; embaixo dela,
   na largura do cartão, cabem */
@media (max-width: 639.98px) {
  .cover-btn {
    grid-row: 1;
  }

  .reading-actions {
    grid-column: 1 / -1;
  }
}
</style>
