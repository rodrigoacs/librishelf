<template>
  <div class="book-view">
    <div class="details-header">
      <!-- Capa pequena ao lado do título (o diálogo só mostra no celular) -->
      <slot name="cover"></slot>
      <div class="title-area">
        <h1
          :id="titleId"
          ref="titleEl"
          class="book-title"
          :class="{ expanded: titleExpanded }"
        >{{ loading && !book.title ? t('bookDialog.loading') : (book.title || t('bookDialog.noTitle')) }}</h1>
        <!-- Título muito longo no celular: 4 linhas e o resto sob demanda -->
        <button
          v-if="titleClamped || titleExpanded"
          type="button"
          class="link-btn muted title-toggle"
          :aria-expanded="titleExpanded ? 'true' : 'false'"
          :aria-controls="titleId"
          @click="titleExpanded = !titleExpanded"
        >{{ titleExpanded ? t('bookDialog.titleLess') : t('bookDialog.titleFull') }}</button>
        <!-- Celular, livro do dono: cada autor é um link para os livros dele -->
        <h2
          v-if="phoneLayout && !isReadOnly && book.authorNames?.length"
          class="book-author author-links"
        >
          <template
            v-for="(name, index) in book.authorNames"
            :key="name"
          >
            <router-link
              :to="{ name: 'library', query: { author: name } }"
              @click="emit('navigate')"
            >{{ name }}</router-link><template v-if="index < book.authorNames.length - 1">, </template>
          </template>
        </h2>
        <h2
          v-else
          class="book-author"
        >{{ book.authors || (loading ? '' : t('bookDialog.unknownAuthor')) }}</h2>
        <template v-if="book.series && !loading">
          <router-link
            v-if="!isReadOnly"
            :to="{ name: 'library', query: { series: book.series, sort: 'series', order: 'asc' } }"
            class="series-line"
            :title="t('series.seeAll', { series: book.series })"
            @click="emit('navigate')"
          >
            <i
              class="pi pi-clone"
              aria-hidden="true"
            ></i>
            {{ seriesLabel }}
          </router-link>
          <span
            v-else
            class="series-line"
          >
            <i
              class="pi pi-clone"
              aria-hidden="true"
            ></i>
            {{ seriesLabel }}
          </span>
        </template>
        <!-- Celular: "Editora · 283 págs. · Categoria" e o status em menu -->
        <template v-if="phoneLayout && !loading && !loadFailed">
          <p
            v-if="phoneMeta"
            class="phone-meta"
          >{{ phoneMeta }}</p>
          <MenuButton
            v-if="!isReadOnly"
            class="status-menu"
            menu-id="book-status-menu"
            variant="accent"
            :icon="currentStatus === 'none' ? 'pi pi-plus' : STATUS_ICONS[currentStatus]"
            :label="statusMenuLabel"
            :aria-label="t('status.menuLabel', { status: statusMenuLabel })"
            :items="statusItems"
          />
        </template>
        <template v-if="!loading && !loadFailed && !(phoneLayout && !isReadOnly)">
          <StarRating
            v-if="!isReadOnly"
            :model-value="book.rating"
            class="rating-row"
            size="lg"
            :disabled="ratingSaving"
            :label="t('rating.label')"
            @update:model-value="value => emit('rate', value)"
          />
          <StarRating
            v-else-if="book.rating"
            :model-value="book.rating"
            class="rating-row"
            size="lg"
            readonly
          />
        </template>
      </div>
      <!-- Ações do dono (Editar, ⋯) ao lado do título -->
      <slot name="actions"></slot>
    </div>

    <slot name="after-header"></slot>

    <div
      v-if="!loading && !loadFailed"
      class="details-content"
    >
      <div
        v-if="!isReadOnly && !phoneLayout"
        class="read-state"
      >
        <div
          class="status-picker"
          role="group"
          :aria-label="t('status.label')"
        >
          <PillButton
            v-for="option in STATUS_OPTIONS"
            :key="option"
            :icon="STATUS_ICONS[option]"
            :label="t(`status.${option}`)"
            :active="currentStatus === option"
            :disabled="readSaving"
            @click="emit('change-status', option)"
          />
        </div>
        <p
          v-if="statusCaption"
          class="status-caption"
        >
          {{ statusCaption }}
          <button
            type="button"
            class="link-btn muted"
            :disabled="readSaving"
            @click="emit('change-status', currentStatus)"
          >{{ t('status.clear') }}</button>
        </p>
      </div>
      <div
        v-else-if="isReadOnly && currentStatus !== 'none'"
        class="read-state"
      >
        <span class="read-pill">
          <i
            :class="STATUS_ICONS[currentStatus]"
            aria-hidden="true"
          ></i>
          {{ statusCaption }}
        </span>
      </div>

      <GroupedList
        v-if="phoneLayout && detailRows.length"
        :title="t('bookDialog.details')"
        hidden-title
        class="detail-rows"
      >
        <GroupedRow
          v-for="row in detailRows"
          :key="row.key"
          :label="row.label"
          :value="row.value"
        />
      </GroupedList>

      <ul
        v-else-if="bodyMeta.length"
        class="meta-line"
      >
        <li
          v-for="item in bodyMeta"
          :key="item.key"
          :title="item.title"
        >{{ item.text }}</li>
      </ul>

      <p
        v-if="showIsbnWarning"
        id="book-isbn-warning"
        class="isbn-warning"
      >
        <i
          class="pi pi-exclamation-triangle"
          aria-hidden="true"
        ></i>
        {{ t('bookDialog.isbnInvalid') }}
      </p>

      <div
        v-if="tagList.length && !phoneLayout"
        class="tags-list"
        :aria-label="t('bookDialog.tags')"
      >
        <span
          v-for="(tag, index) in tagList"
          :key="`${tag}-${index}`"
          class="tag-chip"
          :style="{ '--tag-color': tagColor(tag) }"
        >{{ tag }}</span>
      </div>

      <section
        v-if="!isReadOnly && book.notes"
        class="notes-section"
        aria-labelledby="book-notes-title"
      >
        <h3 class="section-title" id="book-notes-title">
          <i
            class="pi pi-pencil"
            aria-hidden="true"
          ></i>
          {{ t('notes.title') }}
        </h3>
        <p class="notes-text">{{ book.notes }}</p>
      </section>
    </div>
  </div>
</template>

<script>
// Contador entre instâncias, para o id do título (aria-controls do "ver título completo")
const titleSeq = { n: 0 }
</script>

<script setup>
import { computed, ref, watch, nextTick, onMounted, onBeforeUnmount } from 'vue'
import { useI18n } from 'vue-i18n'
import StarRating from '../StarRating.vue'
import PillButton from '../form/PillButton.vue'
import MenuButton from '../ui/MenuButton.vue'
import GroupedList from '../ui/GroupedList.vue'
import GroupedRow from '../ui/GroupedRow.vue'
import { tagColor } from '../../utils/tagColors.js'
import { statusOf, STATUS_OPTIONS, STATUS_ICONS } from '../../utils/readingStatus.js'
import { seriesText } from '../../utils/series.js'

/**
 * O livro aberto, em modo leitura: título, status, editora/ano/ISBN, tags e
 * anotação. Quem salva status e nota é o BookDialog (eventos change-status e rate).
 */
const props = defineProps({
  book: { type: Object, required: true },
  isReadOnly: { type: Boolean, default: false },
  loading: { type: Boolean, default: false },
  loadFailed: { type: Boolean, default: false },
  readSaving: { type: Boolean, default: false },
  ratingSaving: { type: Boolean, default: false },
  // Celular (livro em tela cheia): status e nota vão para o cartão da
  // leitura; editora, páginas e categorias sobem para perto do título
  phoneLayout: { type: Boolean, default: false }
})

const emit = defineEmits(['change-status', 'rate', 'navigate'])
const { t, locale } = useI18n()

const tagList = computed(() => {
  if (!props.book.tags) return []
  return props.book.tags.split(',').map(tag => tag.trim()).filter(Boolean)
})

const showIsbnWarning = computed(() => !props.loading && !props.book.isbnValid)

function formatDate(value) {
  const date = value instanceof Date ? value : new Date(value)
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleDateString(locale.value)
}

// Celular: "Selo Coruja · 283 págs. · Terror" (o ano e o ISBN vão para o
// grupo de detalhes)
const phoneMeta = computed(() => [
  props.book.publisher,
  props.book.page_count ? t('bookDialog.pagesShort', { n: props.book.page_count }, props.book.page_count) : '',
  ...tagList.value
].filter(Boolean).join(' · '))

// Status em menu (celular): o atual marcado, "Tirar status" quando houver um
const statusMenuLabel = computed(() => {
  const status = currentStatus.value
  if (status === 'read') return t('bookDialog.readOn', { date: shortDate(props.book.read_date) })
  if (status === 'none') return t('status.none')
  return statusCaption.value && status === 'reading' ? statusCaption.value : t(`status.${status}`)
})

const statusItems = computed(() => [
  ...STATUS_OPTIONS.map(option => ({
    label: t(`status.${option}`),
    icon: STATUS_ICONS[option],
    checked: currentStatus.value === option,
    disabled: props.readSaving,
    command: () => { if (currentStatus.value !== option) emit('change-status', option) }
  })),
  ...(currentStatus.value !== 'none'
    ? [{ separator: true }, { label: t('status.clear'), icon: 'pi pi-times', disabled: props.readSaving, command: () => emit('change-status', currentStatus.value) }]
    : [])
])

// "21 fev. 2024" (sem os "de" do pt; em inglês, "Feb 21, 2024")
function shortDate(value) {
  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return new Intl.DateTimeFormat(locale.value, { day: 'numeric', month: 'short', year: 'numeric' })
    .formatToParts(date)
    .map(part => (part.type === 'literal' && part.value.trim() === 'de' ? ' ' : part.value))
    .join('')
}

// Celular: ano de publicação e ISBN num grupo de detalhes
const detailRows = computed(() => metaItems.value.filter(item => item.key !== 'publisher').map(item => ({
  key: item.key,
  label: item.key === 'isbn' ? 'ISBN' : t('bookDialog.publishedLabel'),
  value: item.key === 'isbn' ? props.book.isbn : item.text
})))

// Linha de baixo (tablet e computador): editora · ano · ISBN
const bodyMeta = computed(() => metaItems.value)

// Editora · ano · ISBN numa linha só; a data completa fica no title.
const metaItems = computed(() => {
  const items = []
  if (props.book.publisher) items.push({ key: 'publisher', text: props.book.publisher })
  if (props.book.pubdate) {
    items.push({
      key: 'year',
      text: String(props.book.pubdate.getFullYear()),
      title: t('bookDialog.publishedOn', { date: formatDate(props.book.pubdate) })
    })
  }
  if (props.book.isbn) items.push({ key: 'isbn', text: `ISBN ${props.book.isbn}` })
  return items
})

const currentStatus = computed(() => statusOf(props.book))

// Título cortado em 4 linhas abaixo de 640 px: o botão só aparece quando há corte
const titleId = `book-title-${++titleSeq.n}`
const titleEl = ref(null)
const titleExpanded = ref(false)
const titleClamped = ref(false)

function measureTitle() {
  const el = titleEl.value
  // Só onde o CSS corta (line-clamp abaixo de 640 px)
  titleClamped.value = Boolean(el) && !titleExpanded.value &&
    getComputedStyle(el).webkitLineClamp !== 'none' && el.scrollHeight > el.clientHeight + 4
}

let titleObserver = null
onMounted(() => {
  measureTitle()
  if (typeof ResizeObserver !== 'undefined' && titleEl.value) {
    titleObserver = new ResizeObserver(() => measureTitle())
    titleObserver.observe(titleEl.value)
  }
})
onBeforeUnmount(() => titleObserver?.disconnect())
watch(() => [props.book.title, props.loading], () => {
  titleExpanded.value = false
  nextTick(measureTitle)
})

const seriesLabel = computed(() => seriesText(props.book, t, locale.value))

const statusCaption = computed(() => {
  const status = currentStatus.value
  if (status === 'read') {
    const caption = t('bookDialog.readOn', { date: formatDate(props.book.read_date) })
    // No livro de outra pessoa, as releituras aparecem aqui (o dono vê no painel)
    return props.isReadOnly && props.book.read_count > 1
      ? `${caption} · ${t('history.readTimes', { n: props.book.read_count }, props.book.read_count)}`
      : caption
  }
  if (status === 'reading') {
    return props.book.started_at
      ? t('status.readingSince', { date: formatDate(props.book.started_at) })
      : t('status.reading')
  }
  if (status === 'want') return t('status.wantCaption')
  return ''
})
</script>

<style scoped>
.book-view {
  display: flex;
  flex-direction: column;
  gap: var(--space-6);
}

.details-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: var(--space-4);
  /* Espaço para o X do canto não encostar no título. */
  padding-right: var(--space-7);
}

.title-area {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
}

.book-title {
  font-family: var(--font-display);
  font-size: var(--fs-2xl);
  font-weight: 700;
  margin: 0;
  line-height: 1.2;
  color: var(--text-primary);
}

.book-author {
  font-size: var(--fs-lg);
  color: var(--text-secondary);
  margin: 0;
  font-weight: 400;
}

.rating-row {
  margin-top: var(--space-1);
}

/* Lido / marcar como lido */
.read-state {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  flex-wrap: wrap;
}

.read-pill {
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
  padding: var(--space-2) var(--space-3);
  border-radius: var(--radius-pill);
  background: rgba(var(--main-color-rgb), 0.12);
  color: var(--main-color);
  font-weight: 600;
  font-size: var(--fs-md);
}

.read-pill .pi {
  font-size: var(--fs-sm);
}

.read-state:has(.status-picker) {
  flex-direction: column;
  align-items: flex-start;
  gap: var(--space-2);
}

.status-picker {
  display: inline-flex;
  flex-wrap: wrap;
  gap: var(--space-2);
}

.status-caption {
  margin: 0;
  font-size: var(--fs-sm);
  color: var(--text-secondary);
  display: flex;
  align-items: center;
  gap: var(--space-2);
  flex-wrap: wrap;
}

/* Editora · ano · ISBN */
.series-line {
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
  margin-top: var(--space-1);
  color: var(--main-color);
  font-size: var(--fs-md);
  font-weight: 600;
  text-decoration: none;
}

.series-line .pi {
  font-size: var(--fs-sm);
}

a.series-line:hover {
  text-decoration: underline;
}

.series-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 6.5rem;
  gap: var(--space-4);
}

.notes-input {
  resize: vertical;
  min-height: 5.5rem;
  font: inherit;
  line-height: 1.5;
}

.field-hint {
  font-size: var(--fs-xs);
  color: var(--text-secondary);
}

.notes-section {
  border: 1px solid var(--border-color);
  border-radius: var(--radius-md);
  padding: var(--space-3) var(--space-4);
  background: rgba(var(--main-color-rgb), 0.05);
}

.notes-section h3 {
  margin: 0 0 var(--space-2);
  display: flex;
  align-items: center;
  gap: var(--space-2);
}

.notes-text {
  margin: 0;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  color: var(--text-primary);
  line-height: 1.55;
  max-height: 12rem;
  overflow-y: auto;
}

.meta-line {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-wrap: wrap;
  color: var(--text-secondary);
  font-size: var(--fs-md);
  line-height: 1.6;
}

.meta-line li+li::before {
  content: '·';
  margin: 0 var(--space-2);
  color: var(--text-muted);
}

.isbn-warning {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  margin: -0.4rem 0 0;
  color: var(--warning);
  font-size: var(--fs-sm);
}

.tags-list {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
}

.tag-chip {
  font-size: var(--fs-sm);
  font-weight: 500;
  padding: var(--space-1) var(--space-3);
  border-radius: var(--radius-pill);
  color: color-mix(in srgb, var(--tag-color) var(--tint-text), var(--text-primary));
  background: color-mix(in srgb, var(--tag-color) 12%, transparent);
  border: 1px solid color-mix(in srgb, var(--tag-color) 35%, transparent);
}

.details-content {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
}

.title-area {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
}

.book-title {
  font-family: var(--font-display);
  font-size: var(--fs-2xl);
  font-weight: 700;
  margin: 0;
  line-height: 1.2;
  color: var(--text-primary);
}

.book-author {
  font-size: var(--fs-lg);
  color: var(--text-secondary);
  margin: 0;
  font-weight: 400;
}

.book-title {
  overflow-wrap: break-word;
  /* Palavra maior que a linha quebra com hífen (lang da página), não no meio */
  hyphens: auto;
}

/* Com as ações do dono numa linha própria no topo, o título usa a largura toda */
.details-header:has(.book-actions) {
  flex-wrap: wrap;
  padding-right: 0;
}

.title-toggle {
  align-self: flex-start;
  margin-top: -0.25rem;
}

@media (max-width: 1023.98px) {
  .book-title {
    font-size: var(--fs-xl);
  }

  .details-header {
    padding-right: 0;
  }
}

@media (max-width: 639.98px) {
  .book-title:not(.expanded) {
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 4;
    line-clamp: 4;
    overflow: hidden;
  }
}

/* Celular: sem a faixa da capa em cima. As ações (Editar, ⋯) ganham uma
   linha no topo, na altura do X; o título fica logo abaixo, com a largura toda */
@media (max-width: 639.98px) {
  .details-header {
    padding-right: var(--space-7);
    gap: var(--space-4);
  }

  .title-area {
    min-width: 0;
    gap: var(--space-1);
  }

  /* Tela cheia (sem o X ao lado do título) */
  .details-header {
    padding-right: 0;
  }

  /* Título em serifa 26/30, autor em link na cor de destaque */
  .book-title {
    font-size: 1.625rem;
    line-height: 1.15;
  }

  .book-author {
    font-size: var(--fs-body);
    font-weight: 400;
  }

  .author-links a {
    color: var(--main-color);
    text-decoration: none;
  }

  .author-links a:hover {
    text-decoration: underline;
  }

  .phone-meta {
    margin: 0;
    font-size: var(--fs-subhead);
    color: var(--text-secondary);
  }

  .status-menu {
    align-self: flex-start;
    margin-top: var(--space-2);
  }
}

.phone-meta {
  display: none;
}

@media (max-width: 639.98px) {
  .phone-meta {
    display: block;
  }
}
</style>
