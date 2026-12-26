<template>
  <!-- Quais livros entram na imagem, na ordem em que foram tocados -->
  <AppDialog
    v-model:visible="visible"
    :header="t('year.storyBooks')"
    @show="open"
  >
    <div class="sheet-stack">
      <p class="sheet-help">{{ t('year.storyPickHelp', { n: max }) }}</p>
      <SearchField
        v-if="books && books.length > SEARCH_FROM"
        id="year-story-search"
        v-model="query"
        :label="t('year.storyPickSearch')"
        :placeholder="t('year.storyPickSearch')"
      />

      <div
        v-if="!books && !failed"
        class="skeletons"
        aria-busy="true"
        :aria-label="t('common.loading')"
      >
        <AppSkeleton
          v-for="n in 4"
          :key="n"
          height="3.5rem"
        />
      </div>
      <EmptyState
        v-else-if="failed"
        variant="error"
        :title="t('year.storyPickFailed')"
        @action="emit('load')"
      />
      <template v-else>
        <p
          v-if="!shown.length"
          class="sheet-help"
        >{{ t('year.storyPickNone', { q: query.trim() }) }}</p>
        <ul class="pick-list">
          <li
            v-for="book in shown"
            :key="book.bookId"
          >
            <button
              type="button"
              role="checkbox"
              class="pick"
              :class="{ full: isFull && !places.has(book.bookId) }"
              :aria-checked="places.has(book.bookId)"
              :aria-disabled="isFull && !places.has(book.bookId) ? 'true' : undefined"
              @click="toggle(book.bookId)"
            >
              <BookCover
                class="pick-cover"
                aria-hidden="true"
                :book-id="book.bookId"
                :version="book.coverVersion"
                :title="book.title"
                :author="book.authors || ''"
              />
              <span class="pick-text">
                <span class="pick-title">{{ book.title }}</span>
                <span class="pick-author">{{ [book.authors, book.rating ? `${book.rating}★` : ''].filter(Boolean).join(' · ') }}</span>
              </span>
              <span
                class="pick-mark"
                aria-hidden="true"
              >{{ places.get(book.bookId) }}</span>
            </button>
          </li>
        </ul>
      </template>

      <div
        v-if="!failed"
        class="pick-footer"
      >
        <p
          class="sheet-help"
          role="status"
        >{{ status }}</p>
        <AppButton
          :label="t('year.storyPickAuto')"
          class="btn-text btn-secondary"
          :disabled="!books"
          @click="useAutomatic"
        />
        <AppButton
          :label="t('year.storyPickDone')"
          class="btn-primary"
          @click="visible = false"
        />
      </div>
    </div>
  </AppDialog>
</template>

<script setup>
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import AppButton from '../ui/AppButton.vue'
import AppDialog from '../ui/AppDialog.vue'
import AppSkeleton from '../ui/AppSkeleton.vue'
import EmptyState from '../ui/EmptyState.vue'
import SearchField from '../ui/SearchField.vue'
import BookCover from '../BookCover.vue'
import { normalizeText } from '../../utils/normalizeText.js'
import { toggleStoryBook } from '../../utils/yearStoryOptions.js'

/**
 * A escolha vale na hora. Abre com os livros que já estão na imagem marcados;
 * o número mostra a ordem (o 1 fica em destaque). Sem nenhum, valem os mais
 * bem avaliados.
 */
const SEARCH_FROM = 8

const props = defineProps({
  // Todos os livros do ano; null = ainda não chegaram
  books: { type: Array, default: null },
  failed: { type: Boolean, default: false },
  // ids na imagem agora e os que o app escolheria
  current: { type: Array, required: true },
  automatic: { type: Array, required: true },
  max: { type: Number, required: true }
})
// change: ids na ordem; [] = voltar aos mais bem avaliados
const emit = defineEmits(['change', 'load'])
const visible = defineModel('visible', { type: Boolean, default: false })

const { t } = useI18n()
const query = ref('')
const picked = ref([])

const places = computed(() => new Map(picked.value.map((id, i) => [id, i + 1])))
const isFull = computed(() => picked.value.length >= props.max)
const shown = computed(() => {
  const term = normalizeText(query.value.trim())
  return (props.books ?? []).filter(book => !term || normalizeText(`${book.title} ${book.authors ?? ''}`).includes(term))
})
const status = computed(() => {
  if (!picked.value.length) return t('year.storyPickEmpty')
  return t(isFull.value ? 'year.storyPickFull' : 'year.storyPickCount', { n: picked.value.length, max: props.max })
})

function open() {
  query.value = ''
  picked.value = [...props.current]
  if (!props.books) emit('load')
}

function toggle(id) {
  picked.value = toggleStoryBook(picked.value, id, props.max)
  emit('change', picked.value)
}

function useAutomatic() {
  picked.value = [...props.automatic]
  emit('change', [])
}
</script>

<style scoped>
.skeletons,
.pick-list {
  display: flex;
  flex-direction: column;
}

.skeletons {
  gap: var(--space-2);
}

.pick-list {
  margin: 0;
  padding: 0;
  overflow: hidden;
  border-radius: var(--radius-group);
  background: var(--fill-control);
  list-style: none;
}

.pick-list > li + li {
  border-top: 0.5px solid var(--separator);
}

.pick {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  width: 100%;
  min-height: 4rem;
  padding: var(--space-2) var(--space-3);
  border: none;
  background: none;
  color: var(--text-primary);
  font: inherit;
  text-align: left;
  cursor: pointer;
}

.pick:hover {
  background: var(--bg-hover);
}

.pick:focus-visible {
  outline: var(--focus-ring);
  outline-offset: -2px;
}

.pick.full {
  cursor: default;
}

.pick.full > * {
  opacity: 0.55;
}

.pick-cover {
  flex: 0 0 2.25rem;
  width: 2.25rem;
}

.pick-text {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
}

.pick-title {
  font-family: var(--font-display);
  font-weight: 600;
  overflow-wrap: anywhere;
}

.pick-author {
  color: var(--text-secondary);
  font-size: var(--fs-footnote);
}

/* Vazio = caixa por marcar; escolhido = cheio, com o lugar na imagem */
.pick-mark {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 1.6rem;
  height: 1.6rem;
  border: 1.5px solid var(--text-muted);
  border-radius: 50%;
  font-size: var(--fs-footnote);
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}

.pick[aria-checked='true'] .pick-mark {
  border-color: var(--main-solid);
  background: var(--main-solid);
  color: var(--on-main);
}

/* Contagem e saída sempre à mão numa lista longa */
.pick-footer {
  position: sticky;
  bottom: calc(-1 * var(--space-6));
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: var(--space-2);
  margin: 0 calc(-1 * var(--space-6)) calc(-1 * var(--space-6));
  padding: var(--space-3) var(--space-6);
  border-top: 1px solid var(--separator);
  background: var(--bg-panel);
}

.pick-footer > .sheet-help {
  flex: 1 1 100%;
}
</style>
