<template>
  <!-- Faixa de cima (título, busca e ações; presa no topo a partir de
       640 px) e, embaixo, o mesmo bloco em toda largura: atalhos das
       subtelas, "N livros · Recentes ⌄" e os filtros ativos. No celular a
       faixa vira o título grande com ⋯ e rola com a página. -->
  <div
    class="library-top"
    :class="{ collapsed }"
    @focusin="emit('expand')"
  >
    <PageHeader
      large
      compact
      class="header-title"
      :title="t('menu.library')"
    />

    <SearchField
      id="library-search"
      ref="searchInput"
      class="search-area"
      :model-value="searchText"
      :label="t('library.search_label')"
      :placeholder="longPlaceholderFits ? t('library.search_ph') : t('library.search_ph_short')"
      @update:model-value="onSearch"
    />

    <!-- Celular: ⋯ com seleção e grade/lista (adicionar fica no "+" da
         barra de abas e os filtros no "Recentes ⌄") -->
    <div
      v-if="phone"
      class="actions"
    >
      <GlassButton
        icon="pi pi-ellipsis-h"
        :aria-label="t('library.moreActions')"
        aria-haspopup="menu"
        aria-controls="library-more-menu"
        @click="moreMenu?.toggle($event)"
      />
      <PopupMenu
        id="library-more-menu"
        ref="moreMenu"
        :items="moreItems"
      />
    </div>
    <div
      v-else
      class="actions"
    >
      <LibraryViewToggle
        :model-value="view"
        :aria-label="t('library.view_label')"
        @update:model-value="value => emit('view-change', value)"
      />

      <AppButton
        v-tooltip.bottom="t('batch.selectMode')"
        icon="pi pi-check-square"
        class="btn-rounded btn-text action-btn"
        :class="{ 'active-filter': selecting }"
        :aria-pressed="selecting"
        :aria-label="t('batch.selectMode')"
        @click="emit('toggle-select')"
      />

      <AppButton
        v-tooltip.bottom="t('library.filters_adv')"
        icon="pi pi-filter"
        class="btn-rounded btn-text action-btn"
        :class="{ 'active-filter': hasActiveFilters }"
        :aria-label="t('library.filters_adv')"
        :aria-expanded="visibleFilters"
        @click="visibleFilters = true"
      />

      <AppButton
        :label="t('home.addBook')"
        :aria-label="t('home.addBook')"
        icon="pi pi-plus"
        class="btn-rounded btn-primary add-btn"
        @click="addBookDialogVisible = true"
      />
    </div>
  </div>

  <div class="library-subhead">
    <LibraryShortcuts
      :lists="counts.lists"
      :authors="authorsList.length || null"
      :publishers="publishersList.length || null"
      :tags="tagsList.length || null"
      :loans="counts.loans"
    />

    <div class="grid-head">
      <h2
        v-if="booksQuantity !== undefined"
        class="section-title grid-count"
        aria-live="polite"
      >{{ countLabelLong }}</h2>
      <MenuButton
        menu-id="library-sort-menu"
        :label="t(`library.sortShort.${filters.sortField}`)"
        :aria-label="t('library.sortMenu', { current: currentSortLabel })"
        :items="sortMenuItems"
      />
    </div>

    <LibraryActiveFilters
      v-if="hasActiveFilters"
      :filters="filters"
      :other-chips="otherChips"
      @remove="removeFromList"
      @reset="emit('reset')"
    />
  </div>

  <LibraryFiltersDrawer
    v-model:visible="visibleFilters"
    :filters="filters"
    :view="view"
    :authors="authorsList"
    :publishers="publishersList"
    :tags="tagsList"
    @filter-change="forward"
    @view-change="value => emit('view-change', value)"
    @reset="emit('reset')"
  />

  <AddBookDialog
    v-model:visible="addBookDialogVisible"
    @save="onBookCreated"
  />
</template>

<script setup>
import { ref, computed, watch, nextTick, onMounted, onBeforeUnmount } from 'vue'
import { useI18n } from 'vue-i18n'
import PageHeader from './ui/PageHeader.vue'
import SearchField from './ui/SearchField.vue'
import AppButton from './ui/AppButton.vue'
import AddBookDialog from './AddBookDialog.vue'
import LibraryViewToggle from './library/LibraryViewToggle.vue'
import LibraryShortcuts from './library/LibraryShortcuts.vue'
import GlassButton from './ui/GlassButton.vue'
import MenuButton from './ui/MenuButton.vue'
import PopupMenu from './ui/PopupMenu.vue'
import LibraryActiveFilters from './library/LibraryActiveFilters.vue'
import LibraryFiltersDrawer from './library/LibraryFiltersDrawer.vue'
import { useIsPhone } from '../composables/useIsPhone.js'
import { isFiltered } from '../composables/useLibrary.js'
import { useLibraryFilterOptions, hasReadYear } from '../composables/useLibraryFilterOptions.js'
import api from '../services/api.js'
import { librarySearchRequest, takeLibrarySearchRequest } from '../services/librarySearch.js'

const { t, locale } = useI18n()

// Os filtros vêm do useLibrary (fonte única); este componente só exibe e emite
// mudanças. Assim filtros vindos da URL, do "Limpar" do estado vazio etc.
// aparecem aqui como chips.
const props = defineProps({
  // undefined = ainda sem contagem (o selo não aparece)
  booksQuantity: { type: Number, default: undefined },
  libraryTotal: { type: Number, default: null },
  filters: { type: Object, required: true },
  view: { type: String, default: 'grid' },
  selecting: { type: Boolean, default: false },
  // Tablet: a faixa sobe ao rolar para baixo (Library.vue decide)
  collapsed: { type: Boolean, default: false }
})

const emit = defineEmits(['filter-change', 'reset', 'book-created', 'view-change', 'toggle-select', 'expand'])

const visibleFilters = ref(false)
const addBookDialogVisible = ref(false)
const phone = useIsPhone()
const { sortOptions, readStateOptions, readStateLabel, readPeriodLabel } = useLibraryFilterOptions()
const moreMenu = ref(null)

// ⋯ do celular: o que no largo fica em botões ao lado da busca
const moreItems = computed(() => [
  { label: t('batch.selectMode'), icon: 'pi pi-check-square', command: () => emit('toggle-select') },
  { separator: true },
  { heading: t('library.view_label') },
  { label: t('library.view_grid'), icon: 'pi pi-th-large', checked: props.view === 'grid', command: () => emit('view-change', 'grid') },
  { label: t('library.view_list'), icon: 'pi pi-list', checked: props.view === 'list', command: () => emit('view-change', 'list') }
])

// "Recentes ⌄": ordenar e o estado de leitura juntos; o resto na gaveta
const sortMenuItems = computed(() => [
  { heading: t('library.sort_by') },
  ...sortOptions.value.map(option => ({ label: option.label, checked: props.filters.sortField === option.value, command: () => emitFilter('sortField', option.value) })),
  { separator: true },
  { heading: t('library.read_status') },
  ...readStateOptions.value.map(option => ({ label: option.label, checked: props.filters.readState === option.value, command: () => emitFilter('readState', option.value) })),
  { separator: true },
  { label: t('library.moreFilters'), icon: 'pi pi-sliders-h', command: () => { visibleFilters.value = true } }
])

// Contagens dos atalhos que não vêm com os filtros
const counts = ref({ lists: null, loans: null })
async function loadCounts() {
  try {
    const [lists, summary] = await Promise.all([api.getLists(), api.getCollectionSummary()])
    counts.value = { lists: lists.lists?.length ?? null, loans: summary.openLoans ?? null }
  } catch {
    // sem contagem: os atalhos aparecem só com o nome
  }
}
onMounted(loadCounts)

const currentSortLabel = computed(() => sortOptions.value.find(option => option.value === props.filters.sortField)?.label ?? '')

// A ordenação e a busca não contam como filtro aqui (a busca tem o campo)
const hasActiveFilters = computed(() => isFiltered({ ...props.filters, search: '' }))

// Os outros filtros ativos (status, período, série, ISBN) também viram chip
const otherChips = computed(() => {
  const f = props.filters
  const chips = []
  if (f.readState !== 'all') chips.push({ key: 'state', label: readStateLabel(f.readState), remove: () => emitFilter('readState', 'all') })
  if (hasReadYear(f)) chips.push({ key: 'year', label: readPeriodLabel(f), remove: clearReadPeriod })
  if (f.series) chips.push({ key: 'series', label: t('series.chip', { series: f.series }), remove: () => emitFilter('series', '') })
  if (f.isbnStatus === 'invalid') chips.push({ key: 'isbn', label: t('library.invalid_isbn_chip'), remove: () => emitFilter('isbnStatus', 'all') })
  return chips
})

// Placeholder curto ("Buscar livros") sempre que o longo ("Pesquisar por
// título, autor ou ISBN") não cabe no campo: antes era cortado no meio da
// palavra no celular e também a 1440 px, ao lado do ordenar.
const searchInput = ref(null)
const longPlaceholderFits = ref(true)
let measureCtx = null
function measurePlaceholder() {
  const el = searchInput.value?.input
  if (!el || !el.clientWidth) return
  const style = getComputedStyle(el)
  const available = el.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight)
  measureCtx ||= document.createElement('canvas').getContext('2d')
  if (!measureCtx) return
  measureCtx.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`
  longPlaceholderFits.value = measureCtx.measureText(t('library.search_ph')).width <= available
}
let placeholderObserver = null
onMounted(() => {
  measurePlaceholder()
  if (typeof ResizeObserver !== 'undefined' && searchInput.value?.input) {
    placeholderObserver = new ResizeObserver(() => measurePlaceholder())
    placeholderObserver.observe(searchInput.value.input)
  }
  document.fonts?.ready?.then(measurePlaceholder)
})
onBeforeUnmount(() => placeholderObserver?.disconnect())
watch(locale, () => nextTick(measurePlaceholder))

const searchText = ref(props.filters.search || '')
watch(() => props.filters.search, (value) => {
  if (value !== searchText.value) searchText.value = value || ''
})

// "152 livros"; com filtro ou busca, "12 de 150"
const countLabelLong = computed(() => {
  const label = countLabel.value
  return label === String(props.booksQuantity) ? t('library.countBooks', { n: props.booksQuantity }, props.booksQuantity) : label
})

// Com filtro ou busca: "12 de 150"; sem filtro, só o total
const countLabel = computed(() => {
  const shown = props.booksQuantity
  const total = props.libraryTotal
  if (isFiltered(props.filters) && total !== null && total !== shown) return t('library.count_of', { shown, total })
  return String(shown)
})

function emitFilter(key, value) {
  emit('filter-change', { key, value })
}

// Mudança vinda dos chips ou da gaveta ({ key, value, silent? })
function forward(change) {
  emit('filter-change', change)
}

function onSearch(value) {
  searchText.value = value
  emitFilter('search', value)
}

function removeFromList({ key, name }) {
  emitFilter(key, props.filters[key].filter(item => item !== name))
}

// Tirar o período tira o mês junto (ele só existe junto com o ano)
function clearReadPeriod() {
  emit('filter-change', { key: 'readMonth', value: null, silent: true })
  emitFilter('readYear', 'all')
}

const authorsList = ref([])
const publishersList = ref([])
const tagsList = ref([])

async function loadOptions() {
  try {
    const [authorsData, publishersData, tagsData] = await Promise.all([
      api.getAuthors(),
      api.getPublishers(),
      api.getTags()
    ])
    authorsList.value = authorsData
    publishersList.value = publishersData
    tagsList.value = tagsData
  } catch (error) {
    console.error('Erro ao carregar filtros:', error)
  }
}

function onBookCreated() {
  emit('book-created')
  loadOptions()
}

onMounted(loadOptions)

// Aba Biblioteca tocada de novo no topo (celular): foco na busca, com o teclado aberto
function focusSearchIfRequested() {
  if (takeLibrarySearchRequest()) nextTick(() => searchInput.value?.focus())
}
onMounted(focusSearchIfRequested)
watch(librarySearchRequest, focusSearchIfRequested)

// A Library chama isto depois de editar/excluir um livro: autores, editoras e
// tags novos aparecem nos filtros sem recarregar a página.
defineExpose({ reloadOptions: loadOptions, openAddBook: () => { addBookDialogVisible.value = true } })
</script>

<style scoped>
/* Faixa de cima: mesma faixa das outras telas (.page > .page-header), presa
   abaixo da barra do app */
.library-top {
  position: sticky;
  top: var(--app-bar-height, 0px);
  z-index: 100;
  display: flex;
  align-items: center;
  gap: var(--space-6);
  padding: var(--space-4) var(--page-pad-x);
  background-color: var(--bg-panel);
  border-bottom: 1px solid var(--border-color);
  transition: transform 0.2s ease;
}

/* Recolhida (tablet, rolando para baixo): sobe para trás da barra do app */
.library-top.collapsed {
  transform: translateY(calc(-100% - var(--app-bar-height, 0px)));
}

@media (prefers-reduced-motion: reduce) {
  .library-top {
    transition: none;
  }
}

.header-title {
  flex: none;
  white-space: nowrap;
}

.library-top .header-title :deep(.page-header-title) {
  font-size: var(--page-title-size);
}

.search-area {
  flex: 1;
  max-width: 760px;
  min-width: 0;
}

.actions {
  display: flex;
  gap: var(--space-3);
  align-items: center;
  margin-left: auto;
}

.action-btn.btn {
  --btn-fg: var(--text-secondary);
  width: 42px;
  height: 42px;
}

.action-btn.btn:hover:not(:disabled) {
  --btn-bg: var(--bg-hover);
  --btn-fg: var(--text-primary);
}

.action-btn.btn.active-filter {
  --btn-fg: var(--main-color);
  --btn-bg: rgba(var(--main-color-rgb), 0.1);
}

.add-btn {
  font-weight: 600;
  padding: var(--space-2) var(--space-5);
  font-size: var(--fs-md);
}

/* Título e ações ocupam uns 700 px; abaixo de 1200 px de cabeçalho a busca
   numa linha só ficava estreita demais: duas linhas, título e ações em cima,
   busca embaixo. 1460 = 1200 + o menu lateral de 260 px (a partir de
   1024 px; abaixo disso não há menu e a janela já é menor). Sem container
   query: a contenção de layout no .library-container prenderia a BatchBar
   (position: fixed) dentro dele. */
@media (max-width: 1459.98px) {
  .library-top {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    grid-template-areas:
      "title actions"
      "search search";
    gap: var(--space-2) var(--space-3);
  }

  .header-title {
    grid-area: title;
    min-width: 0;
  }

  .actions {
    grid-area: actions;
  }

  .search-area {
    grid-area: search;
    max-width: none;
  }
}

/* Embaixo da faixa, igual em toda largura */
.library-subhead {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  padding: var(--space-5) var(--page-pad-x) 0;
}

.grid-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-3);
  margin-top: var(--space-3);
}

.grid-count {
  margin: 0;
}

/* Tablet: cada pixel da faixa presa é um pixel a menos de estante */
@media (max-width: 1023.98px) {
  .library-top {
    padding-block: var(--space-3);
  }

  .actions {
    gap: var(--space-1);
  }

  .add-btn {
    padding: var(--space-2) var(--space-4);
  }
}

/* Celular: sem faixa; o título grande, com o ⋯ na altura dele, e a busca
   rolam com a página no fundo agrupado */
@media (max-width: 639.98px) {
  .library-top,
  .library-top.collapsed {
    position: static;
    transform: none;
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    grid-template-areas:
      "title actions"
      "search search";
    gap: var(--space-3);
    padding: 0 var(--page-pad-x);
    background: none;
    border-bottom: none;
  }

  .header-title {
    white-space: normal;
  }

  /* Mesma conta do PageHeader (.page-header-actions no título grande) */
  .actions {
    align-self: start;
    margin-top: calc(var(--safe-top, 0px) + var(--space-6) + (1.2 * var(--fs-large-title) - 44px) / 2);
  }

  .library-subhead {
    padding: var(--space-3) var(--page-pad-x) var(--space-2);
  }
}
</style>
