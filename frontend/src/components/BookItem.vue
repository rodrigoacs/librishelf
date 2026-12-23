<template>
  <div
    class="book-card-wrapper"
    :data-book-id="bookId"
  >
    <button
      type="button"
      class="book-card"
      :class="{ 'is-selected': selectable && selected }"
      :aria-pressed="selectable ? selected : undefined"
      v-on="showQuick ? longPress.on : {}"
      @click="onCardClick"
    >
      <span
        ref="coverEl"
        class="cover-wrapper"
        data-cover
      >
        <img
          v-if="!coverMissing"
          :key="bookCoverUrl"
          :src="bookCoverUrl"
          :alt="''"
          loading="lazy"
          decoding="async"
          @error="onCoverError"
        />
        <GeneratedCover
          v-else
          :title="book.title"
          :author="book.authors"
        />
        <span
          class="cover-overlay"
          aria-hidden="true"
        ></span>

        <span
          v-if="selectable"
          class="select-check"
          :class="{ checked: selected }"
          aria-hidden="true"
        ><i class="pi pi-check"></i></span>

        <span
          v-if="status === 'reading'"
          class="reading-tag"
        >
          {{ percent === null ? t('status.reading') : t('book.readingPercent', { n: percent }) }}
          <ProgressBar
            v-if="percent !== null"
            size="xs"
            :value="percent"
          />
        </span>

        <span
          v-if="isRead"
          class="read-mark"
          :title="t('book.read_ribbon')"
          aria-hidden="true"
        ><i class="pi pi-check"></i></span>
      </span>

      <span class="book-details">
        <span
          class="book-title"
          :title="book.title"
        >{{ book.title }}</span>
        <span
          class="book-author"
          :title="book.authors"
        >{{ book.authors }}</span>
        <span
          v-if="book.series"
          class="book-series"
        >{{ seriesText(book, t, locale) }}</span>
        <!-- O nome do botão é o texto visível (status, título, autor, série);
             "Lido" aparece só como o círculo com visto e "Quero ler" não
             aparece na capa: os dois vão em texto para leitor de tela -->
        <span
          v-if="isRead || status === 'want'"
          class="sr-only"
        >, {{ t(`status.${status}`) }}</span>
      </span>
    </button>

    <button
      v-if="showQuick"
      type="button"
      class="quick-read"
      :class="{ 'is-read': isRead, busy: saving }"
      :aria-pressed="isRead"
      :aria-label="isRead ? t('book.quick_unread', { title: book.title }) : t('book.quick_read', { title: book.title })"
      v-tooltip.top="isRead ? t('book.quick_unread_short') : t('book.quick_read_short')"
      :disabled="saving"
      @click="toggleRead"
    >
      <i
        :class="saving ? 'pi pi-spin pi-spinner' : 'pi pi-check'"
        aria-hidden="true"
      ></i>
    </button>

    <!-- Toque longo: o mesmo atalho do botão, que só existe com mouse -->
    <PopupMenu
      v-if="showQuick"
      :id="`book-menu-${bookId}`"
      ref="menu"
      manual
      :items="menuItems"
    />

    <BookDialog
      v-if="displayDialog"
      :bookId="bookId"
      :coverVersion="book.cover_version"
      :isReadOnly="readOnly"
      :preview="book"
      :ownerUsername="ownerUsername"
      :modelValue="displayDialog"
      @update:modelValue="displayDialog = $event"
      @updated="payload => emit('updated', payload)"
      @deleted="id => emit('deleted', id)"
    />
  </div>
</template>

<script setup>
import { ref, computed, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import BookDialog from './BookDialog.vue'
import PopupMenu from './ui/PopupMenu.vue'
import ProgressBar from './ui/ProgressBar.vue'
import { useLongPress } from '../composables/useLongPress.js'
import { useReadToggle } from '../composables/useReadToggle.js'
import { readingPercent } from '../utils/readingProgress.js'
import { statusOf } from '../utils/readingStatus.js'
import { seriesText } from '../utils/series.js'
import { coverUrl, coverFallbackExhausted } from '../utils/covers.js'
import GeneratedCover from './GeneratedCover.vue'
import { shareCoverFrom } from '../services/viewTransitions.js'

const { t, locale } = useI18n()

const props = defineProps({
  book: { type: Object, required: true },
  readOnly: { type: Boolean, default: false },
  ownerUsername: { type: String, default: '' },
  /** Atalho de marcar como lido (só na biblioteca do dono): botão ao passar o mouse, menu no toque longo. */
  quickActions: { type: Boolean, default: false },
  /** Modo seleção (ações em lote): clicar marca/desmarca em vez de abrir. */
  selectable: { type: Boolean, default: false },
  selected: { type: Boolean, default: false },
  /** Quem usa abre o livro pela URL (?book=<id>, evento "open") em vez do diálogo daqui. */
  openInUrl: { type: Boolean, default: false }
})

const emit = defineEmits(['updated', 'deleted', 'toggle-select', 'open'])

// Capa do card: no celular ela "viaja" e vira a capa do livro aberto
const coverEl = ref(null)

function onCardClick() {
  if (longPress.consumed()) return
  if (props.selectable) emit('toggle-select', bookId.value)
  else if (props.openInUrl) {
    shareCoverFrom(coverEl.value)
    emit('open', bookId.value)
  } else displayDialog.value = true
}
const displayDialog = ref(false)

const bookId = computed(() => props.book.book_id ?? props.book.id)
const status = computed(() => statusOf(props.book))
const isRead = computed(() => status.value === 'read')
// O progresso é do dono: na página pública aparece só "Lendo"
const percent = computed(() => (props.readOnly
  ? null
  : readingPercent({ percent: props.book.progress_percent, page: props.book.current_page, total: props.book.page_count })))
const showQuick = computed(() => props.quickActions && !props.readOnly && !props.selectable)
const { saving, toggleRead } = useReadToggle(() => props.book, payload => emit('updated', payload))
const menu = ref(null)
const longPress = useLongPress(() => menu.value?.open(coverEl.value))
const menuItems = computed(() => [
  { label: t('book.open'), icon: 'pi pi-book', command: onCardClick },
  { label: t(isRead.value ? 'book.quick_unread_short' : 'book.quick_read_short'), icon: isRead.value ? 'pi pi-undo' : 'pi pi-check', command: toggleRead }
])
// cover_version null = sem capa: desenha direto, sem pedir a imagem
const bookCoverUrl = computed(() => coverUrl(bookId.value, props.book.cover_version))

// Sem imagem (ou falhou): capa desenhada com título e autor, colorida pelo título.
const coverFailed = ref(false)
watch(bookCoverUrl, () => { coverFailed.value = false })
const coverMissing = computed(() => !bookCoverUrl.value || coverFailed.value)

function onCoverError(event) {
  if (coverFallbackExhausted(event)) coverFailed.value = true
}

</script>

<style scoped>
.book-card-wrapper {
  display: flex;
  min-width: 0;
  position: relative;
}

/* O círculo fica no canto de baixo da capa (2:3): 150cqw = altura da capa */
.book-card-wrapper {
  container-type: inline-size;
}

/* Lido: um visto discreto no canto de baixo da capa. O botão de marcar e
   desmarcar fica no mesmo lugar, maior, e só aparece com o mouse em cima ou
   com o foco do teclado; no toque o atalho é o toque longo. */
.quick-read,
.read-mark {
  position: absolute;
  top: calc(150cqw - 22px - var(--space-2));
  right: var(--space-2);
  z-index: 4;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  padding: 0;
  border: none;
  border-radius: 50%;
  background: rgba(0, 0, 0, 0.55);
  color: #ffffff;
}

.read-mark {
  pointer-events: none;
}

.quick-read {
  top: calc(150cqw - 32px - var(--space-2));
  width: 32px;
  height: 32px;
  background: rgba(0, 0, 0, 0.75);
  box-shadow: inset 0 0 0 1.5px rgba(255, 255, 255, 0.9);
  cursor: pointer;
  opacity: 0;
  transition: transform var(--dur-short) var(--ease-standard), opacity var(--dur-short) linear;
}

.quick-read.is-read {
  background: #ffffff;
  color: var(--main-solid);
}

.quick-read:focus-visible,
.quick-read.busy {
  opacity: 1;
}

@media (hover: none) {
  .quick-read {
    display: none;
  }
}

.quick-read .pi,
.read-mark .pi {
  font-size: 0.7rem;
  font-weight: 800;
}

.quick-read:focus-visible {
  outline: var(--focus-ring);
  outline-offset: 2px;
}

@media (hover: hover) {
  /* Acompanha o card, que sobe 5 px ao passar o mouse */
  .book-card-wrapper:hover .quick-read,
  .book-card-wrapper:hover .read-mark {
    transform: translateY(-5px);
  }

  .book-card-wrapper:hover .quick-read {
    opacity: 1;
  }
}

button.book-card {
  flex: 1;
  /* O toque longo é do menu daqui, não do iOS (salvar a imagem) */
  -webkit-touch-callout: none;
  border: none;
  font: inherit;
  color: inherit;
  text-align: left;
  padding: 0;
  width: 100%;
  appearance: none;
}

.book-card {
  display: flex;
  flex-direction: column;
  width: 100%;
  background-color: var(--bg-panel);
  border-radius: var(--radius-md);
  overflow: hidden;
  transition: transform 0.2s ease, box-shadow 0.2s ease, border-color 0.2s;
  cursor: pointer;
  box-shadow: var(--shadow-2);
  position: relative;
}

@media (hover: hover) {
  .book-card:hover {
    transform: translateY(-5px);
    box-shadow: var(--shadow-3);
    border-color: var(--border-hover);
  }

  /* No toque quem afunda é o [data-pressed] (services/press.js), que espera
     para ver se é rolagem; o :active afundava em todo começo de rolagem */
  .book-card:active {
    transform: scale(0.98);
  }
}

.cover-wrapper {
  display: block;
  position: relative;
  width: 100%;
  aspect-ratio: 2 / 3;
  overflow: hidden;
  background-color: var(--bg-hover);
  isolation: isolate;
}

.cover-wrapper img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  position: relative;
  z-index: 1;
}

/* Só com mouse: no toque, uma camada gráfica por capa pesava na rolagem e na
   troca de tela */
@media (hover: hover) {
  .cover-wrapper img {
    transition: transform 0.3s ease;
    will-change: transform;
    backface-visibility: hidden;
  }
}

.book-card:hover .cover-wrapper img {
  transform: scale(1.05);
}

.cover-overlay {
  position: absolute;
  bottom: 0;
  left: 0;
  width: 100%;
  height: 40%;
  background: linear-gradient(to top, rgba(0, 0, 0, 0.6) 0%, transparent 100%);
  pointer-events: none;
  z-index: 2;
}

.select-check {
  position: absolute;
  top: 8px;
  left: 8px;
  z-index: 4;
  width: 28px;
  height: 28px;
  border-radius: var(--radius-md);
  border: 2px solid #ffffff;
  background: rgba(0, 0, 0, 0.45);
  display: flex;
  align-items: center;
  justify-content: center;
  color: transparent;
  box-shadow: var(--shadow-2);
}

.select-check.checked {
  background: var(--main-solid);
  border-color: var(--main-solid);
  color: var(--on-main);
}

.select-check .pi {
  font-size: var(--fs-sm);
  font-weight: 700;
}

.book-card.is-selected {
  outline: var(--focus-ring);
  outline-offset: var(--focus-offset);
}

.reading-tag {
  position: absolute;
  inset: auto 0 0;
  z-index: 3;
  display: grid;
  gap: 5px;
  padding: var(--space-5) var(--space-2) var(--space-2);
  background: linear-gradient(transparent, rgba(0, 0, 0, 0.85));
  color: #ffffff;
  font-size: var(--fs-xs);
  font-weight: 600;
  --bar-fill: #3a86ff;
  --bar-track: rgba(255, 255, 255, 0.3);
}

.book-details {
  display: block;
  padding: 12px;
  display: flex;
  flex-direction: column;
  gap: 4px;
  z-index: 2;
  background-color: var(--bg-panel);
}

.book-title {
  display: block;
  font-size: var(--fs-md);
  font-weight: 600;
  color: var(--text-primary);
  margin: 0;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  line-clamp: 2;
  overflow: hidden;
  line-height: 1.3;
}

.book-author {
  display: block;
  font-size: var(--fs-sm);
  color: var(--text-secondary);
  margin: 0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
/* Celular (redesign HIG): só a capa (raio 4, sombra leve) e o título em
   uma linha embaixo, sem card. Autor e série continuam no
   nome do botão (fora da vista), para leitor de tela e para os testes. */
@media (max-width: 639.98px) {
  .book-card,
  .book-details {
    background: none;
    box-shadow: none;
  }

  .book-card {
    overflow: visible;
    border-radius: 0;
  }

  .cover-wrapper {
    border-radius: 4px;
    box-shadow: 0 1px 4px rgba(0, 0, 0, 0.18);
  }

  .cover-overlay {
    display: none;
  }

  .book-details {
    padding: var(--space-2) 0 0;
  }

  .book-title {
    display: block;
    overflow: hidden;
    font-size: var(--fs-footnote);
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .book-author,
  .book-series {
    position: absolute;
    width: 1px;
    height: 1px;
    padding: 0;
    margin: -1px;
    overflow: hidden;
    clip: rect(0, 0, 0, 0);
    white-space: nowrap;
    border: 0;
  }
}

.book-series {
  display: block;
  font-size: var(--fs-xs);
  font-weight: 600;
  color: var(--main-color);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
</style>
