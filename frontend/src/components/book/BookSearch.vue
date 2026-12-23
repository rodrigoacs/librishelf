<template>
  <div class="book-search">
    <div class="search-row">
      <SearchField
        :id="`${idPrefix}-search`"
        ref="field"
        v-model="query"
        class="search-input"
        :label="t('bookSearch.label')"
        :placeholder="t('bookSearch.placeholder')"
        maxlength="200"
        :aria-controls="`${idPrefix}-search-results`"
        @keydown.enter.prevent="searchNow"
      />
      <AppButton
        v-if="canScan"
        :label="t('scanner.title')"
        icon="pi pi-camera"
        class="btn-secondary scan-btn"
        @click="scannerOpen = true"
      />
    </div>
    <p
      v-if="state === 'idle' && !loading"
      class="hint"
    >{{ t('bookSearch.hint') }}</p>

    <BarcodeScanner
      v-if="canScan"
      v-model:visible="scannerOpen"
      @detected="onScanned"
    />

    <div
      :id="`${idPrefix}-search-results`"
      class="results"
      :aria-busy="loading ? 'true' : 'false'"
    >
      <p
        class="sr-only"
        aria-live="polite"
      >{{ liveText }}</p>

      <ul
        v-if="loading && results.length === 0"
        class="result-list"
        aria-hidden="true"
      >
        <li
          v-for="n in isbn ? 1 : 3"
          :key="n"
          class="result skeleton-row"
        >
          <AppSkeleton
            width="2.75rem"
            height="4rem"
            border-radius="var(--radius-sm)"
          />
          <div class="skeleton-text">
            <AppSkeleton
              width="70%"
              height="0.95rem"
            />
            <AppSkeleton
              width="45%"
              height="0.8rem"
            />
          </div>
        </li>
      </ul>

      <ul
        v-else-if="results.length"
        class="result-list"
        :class="{ stale: loading }"
      >
        <li
          v-for="(item, index) in results"
          :key="item.olWorkKey || index"
        >
          <!-- Livro que já está na estante abre; os outros marcam a escolha -->
          <button
            type="button"
            class="result"
            :class="{ picked: item === picked }"
            :aria-pressed="item.ownedBookId ? undefined : item === picked"
            @click="item.ownedBookId ? emit('open', item.ownedBookId) : picked = item"
          >
            <span class="thumb">
              <img
                v-if="item.coverId && !brokenCovers.has(item.coverId)"
                :src="api.isbnCoverUrl(item.coverId, 'M')"
                alt=""
                loading="lazy"
                decoding="async"
                @error="brokenCovers.add(item.coverId)"
              />
              <i
                v-else
                class="pi pi-book"
                aria-hidden="true"
              ></i>
            </span>
            <span class="info">
              <span class="title">{{ item.title }}</span>
              <span
                v-if="item.authors.length"
                class="line"
              >{{ item.authors.join(', ') }}</span>
              <span class="line">{{ item.ownedBookId ? t('bookSearch.owned') : editionText(item) }}</span>
            </span>
            <i
              v-if="item.ownedBookId"
              class="pi pi-chevron-right chevron"
              aria-hidden="true"
            ></i>
            <span
              v-else
              class="mark"
              aria-hidden="true"
            ><i class="pi pi-check"></i></span>
          </button>
        </li>
      </ul>

      <p
        v-else-if="message"
        class="message"
        :class="{ error: state === 'error' || state === 'invalid' }"
      >{{ message }}</p>

      <p
        v-if="results.length"
        class="source"
      >{{ t('bookSearch.source') }}</p>
    </div>
  </div>
</template>

<script setup>
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import AppButton from '../ui/AppButton.vue'
import AppSkeleton from '../ui/AppSkeleton.vue'
import SearchField from '../ui/SearchField.vue'
import BarcodeScanner from './BarcodeScanner.vue'
import api from '../../services/api.js'
import { hasCamera } from '../../services/barcode.js'
import { useBookLookup } from '../../composables/useBookLookup.js'

/**
 * Achar o livro por título, autor, ISBN ou câmera (composables/useBookLookup.js).
 * v-model:picked é o resultado escolhido; "open" pede para abrir um livro que
 * já está na estante; "isbn" acompanha o ISBN digitado (null se não é um).
 */
const props = defineProps({
  idPrefix: { type: String, required: true },
  // Abrir já com a câmera (primeiros passos)
  scan: { type: Boolean, default: false }
})
const picked = defineModel('picked', { type: Object, default: null })
const emit = defineEmits(['open', 'isbn'])
const { t } = useI18n()

const { query, isbn, results, picked: chosen, loading, state, message, searchNow, onScanned } = useBookLookup()
watch(chosen, value => { picked.value = value })
watch(picked, value => { chosen.value = value })
watch(isbn, value => emit('isbn', value))

const field = ref(null)
const brokenCovers = reactive(new Set())

const canScan = ref(false)
const scannerOpen = ref(false)
onMounted(async () => {
  canScan.value = await hasCamera()
  if (canScan.value && props.scan) scannerOpen.value = true
})

const liveText = computed(() => {
  if (loading.value) return t('bookSearch.searching')
  if (state.value === 'done') return t('bookSearch.found', { n: results.value.length }, results.value.length)
  return message.value
})

// "Companhia das Letras, 2009": o que distingue uma edição da outra
function editionText(item) {
  const year = item.year || (item.pubDate ? item.pubDate.slice(0, 4) : '')
  return [item.publisher, year].filter(Boolean).join(', ') || t('bookSearch.noIsbn')
}

defineExpose({ focus: () => field.value?.focus() })
</script>

<style scoped>
.book-search {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}

.search-row {
  display: flex;
  gap: var(--space-3);
}

.search-input {
  flex: 1;
}

.search-input :deep(.search-field-input) {
  height: 3.25rem;
  border-radius: var(--radius-md);
}

.scan-btn.btn {
  flex: none;
  min-height: 3.25rem;
  border-radius: var(--radius-md);
}

.hint,
.source,
.message {
  margin: 0;
  font-size: var(--fs-sm);
  color: var(--text-secondary);
}

.results {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
}

.result-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  border-radius: var(--radius-group);
  background: var(--bg-input);
  overflow: hidden;
  transition: opacity 0.15s ease;
}

.result-list.stale {
  opacity: 0.55;
}

.result-list li + li {
  border-top: 1px solid var(--separator);
}

.result {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  width: 100%;
  padding: var(--space-3) var(--space-4);
  border: none;
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
}

button.result:hover {
  background: var(--bg-hover);
}

button.result.picked {
  background: rgba(var(--main-color-rgb), 0.16);
}

button.result:focus-visible {
  outline: var(--focus-ring);
  outline-offset: -2px;
  border-radius: var(--radius-group);
}

.thumb {
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 2.75rem;
  height: 4rem;
  border-radius: var(--radius-sm);
  overflow: hidden;
  background: var(--fill-control);
  color: var(--text-secondary);
}

.thumb img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.info {
  display: flex;
  flex-direction: column;
  gap: 0.15rem;
  min-width: 0;
  flex: 1;
}

.title {
  font-weight: 600;
  color: var(--text-primary);
  line-height: 1.3;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.line {
  font-size: var(--fs-sm);
  color: var(--text-secondary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.chevron {
  flex: none;
  width: 24px;
  color: var(--text-secondary);
  font-size: var(--fs-sm);
  text-align: center;
}

/* Círculo da escolha: vazado, e cheio com o visto no livro escolhido */
.mark {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  border-radius: 50%;
  box-shadow: inset 0 0 0 1.5px var(--border-hover);
  color: transparent;
  font-size: var(--fs-xs);
}

.picked .mark {
  background: var(--main-solid);
  box-shadow: none;
  color: var(--on-main);
}

.skeleton-row {
  cursor: default;
}

.skeleton-text {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  flex: 1;
}

.message {
  padding: var(--space-3) var(--space-4);
  border-radius: var(--radius-md);
  background: var(--bg-input);
  line-height: 1.45;
}

.message.error {
  color: var(--red);
}

@media (max-width: 639.98px) {
  .search-row {
    flex-direction: column;
  }
}
</style>
