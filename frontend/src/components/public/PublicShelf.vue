<template>
  <FavoriteBooks
    v-if="favorites.length && defaultShelf"
    :items="favorites"
    @open="id => emit('open', id)"
  />

  <div class="shelf-toolbar">
    <FilterPills
      class="status-pills"
      :model-value="shelf.status"
      :options="statusOptions"
      :label="t('publicPage.statusLabel')"
      @update:model-value="value => emit('change', { status: value })"
    />
    <div class="shelf-tools">
      <button
        type="button"
        class="tool"
        :aria-expanded="searchOpen"
        aria-controls="public-shelf-search-box"
        @click="toggleSearch"
      >
        <i
          class="pi pi-search"
          aria-hidden="true"
        ></i>
        <span class="tool-label">{{ t('publicPage.search') }}</span>
      </button>
      <MenuButton
        menu-id="public-shelf-sort"
        :variant="phone ? 'icon' : 'fill'"
        icon="pi pi-sort-alt"
        :label="t(`publicPage.sort.${shelf.sort}`)"
        :aria-label="`${t('publicPage.sortLabel')}: ${t(`publicPage.sort.${shelf.sort}`)}`"
        :items="sortItems"
      />
    </div>
  </div>
  <SearchField
    v-if="searchOpen"
    id="public-shelf-search"
    ref="searchField"
    v-model="searchInput"
    class="shelf-search"
    :placeholder="t('publicPage.searchPlaceholder')"
    :maxlength="100"
    @clear="emit('change', { search: '' })"
  />

  <div
    v-if="loading && books.length === 0"
    class="books-grid"
    aria-busy="true"
    :aria-label="t('common.loading')"
  >
    <div
      v-for="n in 10"
      :key="n"
      class="book-skeleton"
    >
      <AppSkeleton
        class="cover-skeleton"
        height="auto"
        border-radius="var(--radius-md)"
      />
      <AppSkeleton
        width="85%"
        height="1rem"
      />
      <AppSkeleton
        width="60%"
        height="0.8rem"
      />
    </div>
  </div>

  <EmptyState
    v-else-if="error && books.length === 0"
    variant="error"
    :title="t('publicLibrary.error')"
    @action="emit('retry')"
  />

  <EmptyState
    v-else-if="books.length === 0 && !defaultShelf"
    icon="pi pi-filter-slash"
    :title="t('publicPage.noResults')"
    compact
  >
    <template #action>
      <AppButton
        :label="t('publicPage.clearFilters')"
        class="btn-outlined btn-secondary"
        @click="clear"
      />
    </template>
  </EmptyState>

  <EmptyState
    v-else-if="books.length === 0"
    icon="pi pi-book"
    :title="t('publicLibrary.empty')"
  />

  <template v-else>
    <p
      v-if="!defaultShelf"
      class="shelf-count"
      role="status"
    >{{ t('publicLibrary.count', { count: total }, total) }}</p>
    <div class="books-grid">
      <BookItem
        v-for="book in books"
        :key="book.book_id"
        :book="book"
        read-only
        :owner-username="username"
      />
    </div>

    <div
      v-if="books.length < total"
      ref="sentinel"
      class="sentinel"
    >
      <i
        v-if="loading"
        class="pi pi-spin pi-spinner loading-more-icon"
        :aria-label="t('common.loading')"
      ></i>
    </div>
  </template>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import AppButton from '../ui/AppButton.vue'
import MenuButton from '../ui/MenuButton.vue'
import AppSkeleton from '../ui/AppSkeleton.vue'
import EmptyState from '../ui/EmptyState.vue'
import SearchField from '../ui/SearchField.vue'
import FilterPills from '../ui/FilterPills.vue'
import BookItem from '../BookItem.vue'
import FavoriteBooks from './FavoriteBooks.vue'
import { useIsPhone } from '../../composables/useIsPhone.js'
import { SHELF_SORTS, SHELF_STATUSES } from '../../utils/publicShelf.js'

/**
 * Aba Estante da página pública: favoritos, status, busca, ordem e a grade
 * com rolagem infinita. Os livros e o estado da URL são do pai:
 *   change({ status | search | sort }), clear, more (próxima página), retry, open(id).
 */
const props = defineProps({
  books: { type: Array, required: true },
  total: { type: Number, required: true },
  loading: { type: Boolean, default: false },
  error: { type: Boolean, default: false },
  favorites: { type: Array, default: () => [] },
  // { all, read, reading, want }: quantidade ao lado de cada status
  counts: { type: Object, default: () => ({}) },
  shelf: { type: Object, required: true },
  defaultShelf: { type: Boolean, default: true },
  username: { type: String, required: true }
})
const emit = defineEmits(['change', 'clear', 'more', 'retry', 'open'])

const SEARCH_DEBOUNCE = 350

const { t } = useI18n()
const phone = useIsPhone()

const statusOptions = computed(() => SHELF_STATUSES.map(value => ({ value, label: t(`publicPage.status.${value}`), count: props.counts[value] })))
const sortItems = computed(() => Object.keys(SHELF_SORTS).map(value => ({
  label: t(`publicPage.sort.${value}`),
  checked: value === props.shelf.sort,
  command: () => emit('change', { sort: value })
})))

// A busca abre pela lupa (já aberta quando o link traz um texto); fechar limpa
const searchOpen = ref(Boolean(props.shelf.search))
const searchField = ref(null)
async function toggleSearch() {
  searchOpen.value = !searchOpen.value
  if (!searchOpen.value) {
    if (searchInput.value) emit('change', { search: '' })
    searchInput.value = ''
    return
  }
  await nextTick()
  searchField.value?.focus()
}

// Busca: digita à vontade, a URL (e a lista) muda depois de uma pausa
const searchInput = ref(props.shelf.search)
let searchTimer = null
watch(searchInput, value => {
  clearTimeout(searchTimer)
  searchTimer = setTimeout(() => {
    if (value.trim() !== props.shelf.search) emit('change', { search: value })
  }, SEARCH_DEBOUNCE)
})
watch(() => props.shelf.search, value => {
  if (value !== searchInput.value.trim()) searchInput.value = value
})

function clear() {
  searchInput.value = ''
  emit('clear')
}

// Rolagem infinita, como na biblioteca do dono. Depois de cada página o
// sentinela é observado de novo: se ainda estiver à vista (tela alta), a
// próxima página vem sem precisar rolar.
const sentinel = ref(null)
const observer = new IntersectionObserver((entries) => {
  if (entries[0]?.isIntersecting && !props.loading && props.books.length < props.total) emit('more')
}, { rootMargin: '400px' })

function observeSentinel() {
  observer.disconnect()
  if (sentinel.value) observer.observe(sentinel.value)
}

watch(() => props.books, observeSentinel, { flush: 'post' })
onMounted(observeSentinel)

onBeforeUnmount(() => {
  observer.disconnect()
  clearTimeout(searchTimer)
})
</script>

<style scoped>
.shelf-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-3);
}

.status-pills {
  flex: 1;
  min-width: 0;
}

.shelf-tools {
  display: flex;
  flex: none;
  align-items: center;
  gap: var(--space-2);
}

.tool {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: var(--space-2);
  min-height: 40px;
  padding: 0 var(--space-4);
  border: none;
  border-radius: var(--radius-pill);
  background: var(--fill-control);
  color: var(--text-primary);
  font: inherit;
  font-size: var(--fs-subhead);
  cursor: pointer;
}

.tool:focus-visible {
  outline: var(--focus-ring);
  outline-offset: var(--focus-offset);
}

.shelf-search {
  max-width: 34rem;
}

.shelf-count {
  margin: 0;
  color: var(--text-secondary);
  font-size: var(--fs-sm);
}

.books-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(160px, 1fr));
  gap: var(--space-7);
  justify-content: center;
}

.sentinel {
  height: 80px;
  display: flex;
  justify-content: center;
  align-items: center;
  margin-top: var(--space-4);
}

.loading-more-icon {
  font-size: var(--fs-xl);
  color: var(--main-color);
}

.book-skeleton {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  min-width: 0;
}

.cover-skeleton {
  aspect-ratio: 2 / 3;
  height: auto !important;
  margin-bottom: var(--space-2);
}

@media (max-width: 639.98px) {
  .books-grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: var(--space-4) var(--space-3);
  }

  /* Os status rolam para o lado; a lupa e a ordem ficam paradas */
  .shelf-toolbar > .status-pills {
    margin-right: 0;
    padding-right: 0;
  }

  .tool {
    width: 44px;
    height: 44px;
    padding: 0;
  }

  .tool-label {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }

  .shelf-search {
    max-width: none;
  }
}
</style>
