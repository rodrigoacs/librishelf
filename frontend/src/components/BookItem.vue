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
          v-if="status === 'reading' || status === 'want'"
          class="status-badge"
          :class="status"
        >{{ t(`status.${status}`) }}</span>

        <span
          v-if="isRead && !showQuick"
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
             "Lido" aparece só como o círculo com visto, então vai em texto
             para leitor de tela -->
        <span
          v-if="isRead"
          class="sr-only"
        >, {{ t('status.read') }}</span>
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

    <BookDialog
      v-if="displayDialog"
      :bookId="bookId"
      :coverVersion="book.cover_version"
      :isReadOnly="readOnly"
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
import { useReadToggle } from '../composables/useReadToggle.js'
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
  /** Botão de marcar como lido sobre a capa (só na biblioteca do dono). */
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
// Na biblioteca do dono o círculo do canto da capa é o botão: lido = branco
// com o visto (tocar desmarca); não lido = círculo vazado.
const showQuick = computed(() => props.quickActions && !props.readOnly && !props.selectable)
const { saving, toggleRead } = useReadToggle(() => props.book, payload => emit('updated', payload))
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

/* Marcar como lido sem abrir o livro: o círculo de 22 px no canto de baixo
   da capa é o botão. Lido = branco com o visto na cor de destaque; não lido
   = vazado (anel branco sobre fundo escuro). No toque o ::after (main.css)
   leva a área a 44 px. */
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
  background: #ffffff;
  color: var(--main-solid);
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.3);
}

.read-mark {
  pointer-events: none;
}

.quick-read {
  cursor: pointer;
  transition: transform var(--dur-short) var(--ease-standard), background-color var(--dur-short) linear;
}

.quick-read .pi,
.read-mark .pi {
  font-size: 0.7rem;
  font-weight: 800;
}

.quick-read:not(.is-read) {
  background: rgba(0, 0, 0, 0.35);
  box-shadow: inset 0 0 0 1.5px rgba(255, 255, 255, 0.9);
  color: transparent;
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

  .quick-read:not(.is-read):hover {
    color: rgba(255, 255, 255, 0.9);
  }
}

button.book-card {
  flex: 1;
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
  transition: transform 0.3s ease;
  position: relative;
  z-index: 1;
  will-change: transform;
  backface-visibility: hidden;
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

.status-badge {
  position: absolute;
  left: 8px;
  bottom: 8px;
  z-index: 3;
  padding: 0.2rem var(--space-2);
  border-radius: var(--radius-pill);
  font-size: var(--fs-xs);
  font-weight: 700;
  letter-spacing: 0.2px;
  line-height: 1.3;
  box-shadow: var(--shadow-2);
}

.status-badge.reading {
  background: var(--main-solid);
  color: var(--on-main);
}

.status-badge.want {
  background: rgba(0, 0, 0, 0.6);
  color: #ffffff;
  border: 1px solid rgba(255, 255, 255, 0.35);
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
   uma linha embaixo, sem card. Autor, série e o selo de status continuam no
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
  .book-series,
  .status-badge {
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
