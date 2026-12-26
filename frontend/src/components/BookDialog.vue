<template>
  <AppDialog
    v-model:visible="visible"
    :size="isEditing ? 'xl' : 'lg'"
    :dismissable="!isEditing"
    :close-on-escape="!isEditing"
    :before-close="confirmLeave"
    :sheet="false"
    page
    :back-closes="!inUrl"
    :animate-close="!inUrl"
    dialog-class="book-form-dialog"
    :aria-label="book.title || t('bookDialog.dialog_label')"
    @hide="closeDialog"
  >
    <div
      ref="shell"
      class="dialog-shell"
      :class="{ viewing: !isEditing }"
    >
      <BookPageBar
        v-if="phone"
        :back-label="backLabel"
        :show-actions="ownerReady && !isEditing"
        @back="requestClose"
        @edit="editMode"
        @more="event => moreMenu.toggle(event)"
      />
      <IconButton
        v-else
        class="close-btn"
        icon="pi pi-times"
        :label="t('common.close')"
        @click="requestClose"
      />
      <PopupMenu
        id="book-more-menu"
        ref="moreMenu"
        :items="moreItems"
      />

      <BookEditForm
        v-if="isEditing"
        ref="editForm"
        mode="edit"
        :book-id="bookId"
        :initial="book"
        :cover-version="currentCoverVersion"
        :confirm-message="t('bookDialog.confirmSave')"
        id-prefix="book-edit"
        @saved="onSaved"
        @cancel="isEditing = false"
      />

      <div
        v-else
        class="dialog-body"
      >
        <BookCoverPanel
          :url="displayCoverUrl"
          :missing="coverMissing"
          :title="book.title"
          :authors="book.authors"
          @error="onCoverError"
        />

        <div class="details-section">
          <!-- Abaixo de 1024 px: faixa da capa atrás do topo (foto desfocada
               ou a cor da capa desenhada); rola junto com o conteúdo -->
          <div
            class="cover-band"
            :style="coverMissing ? { '--cover-color': colorFor(book.title || book.authors) } : undefined"
            aria-hidden="true"
          >
            <img
              v-if="!coverMissing"
              :src="displayCoverUrl"
              alt=""
            />
          </div>
          <BookView
            :book="book"
            :is-read-only="isReadOnly"
            :loading="loading"
            :load-failed="loadFailed"
            :read-saving="readSaving"
            :rating-saving="ratingSaving"
            @change-status="chooseStatus"
            @rate="quickRate"
            @navigate="visible = false"
          >
            <template
              v-if="ownerReady && !phone"
              #actions
            >
              <BookActions
                @edit="editMode"
                @more="event => moreMenu.toggle(event)"
              />
            </template>
            <!-- A leitura logo depois do cabeçalho, antes do resto -->
            <template
              v-if="ownerReady"
              #after-header
            >
              <ReadingPanel
                ref="readingPanel"
                :book-id="bookId"
                :book="book"
                :finishing="readSaving"
                @changed="onReadingChanged"
                @finish="finishReading"
                @notes="editNotes"
              >
                <!-- Nota e resenha: abertas no livro lido; antes, atrás de uma linha -->
                <template #opinion>
                  <GroupedList v-if="!isRead">
                    <GroupedRow
                      :label="t('bookDialog.opinion')"
                      :help="book.rating ? '' : t('bookDialog.opinionLater')"
                      :value="book.rating ? t('rating.outOf', { n: book.rating }) : ''"
                      icon="pi pi-star"
                      :trail-icon="opinionOpen ? 'pi pi-chevron-down' : 'pi pi-chevron-right'"
                      interactive
                      :aria-expanded="opinionOpen ? 'true' : 'false'"
                      aria-controls="book-opinion"
                      @click="opinionOpen = !opinionOpen"
                    />
                  </GroupedList>
                  <div
                    v-show="isRead || opinionOpen"
                    id="book-opinion"
                    ref="opinionEl"
                    class="opinion"
                    tabindex="-1"
                  >
                    <BookRateBlock
                      :rating="book.rating"
                      :saving="ratingSaving"
                      @rate="quickRate"
                    />
                    <ReviewEditor
                      ref="reviewEditor"
                      :book-id="bookId"
                      :notes="book.notes || ''"
                    />
                    <GroupedList v-if="isRead">
                      <GroupedRow
                        :label="t('story.create')"
                        :help="t('story.createHelp')"
                        icon="pi pi-image"
                        interactive
                        @click="shareBook"
                      />
                    </GroupedList>
                  </div>
                </template>
              </ReadingPanel>
            </template>
            <template #cover>
              <span
                class="mini-cover"
                aria-hidden="true"
                data-shared-cover
              >
                <img
                  v-if="!coverMissing"
                  :src="displayCoverUrl"
                  alt=""
                  @error="onCoverError"
                />
                <GeneratedCover
                  v-else
                  :title="book.title"
                  :author="book.authors"
                />
              </span>
            </template>
          </BookView>

          <BookPublicReview
            v-if="isReadOnly && !loading && book.review"
            :review="book.review"
            :owner-username="ownerUsername"
          />

          <BookCollection
            v-if="ownerReady"
            :book-id="bookId"
            :book-title="book.title"
          >
            <!-- Editora, ano e ISBN: fechados, só para quem procura -->
            <GroupedFold
              v-if="book.isbn || book.pubdate"
              v-model:open="editionOpen"
              :label="t('bookDialog.edition')"
              :help="editionValue"
              icon="pi pi-info-circle"
              flush
            >
              <BookEditionRows :book="book" />
            </GroupedFold>
          </BookCollection>

          <BookCommunity
            v-if="ownerReady"
            :book-id="bookId"
            :book-title="book.title"
          />
        </div>
      </div>
    </div>
  </AppDialog>
  <AddToListDialog
    v-if="!isReadOnly && bookId"
    v-model:visible="addToListOpen"
    :book-id="bookId"
    :book-title="book.title"
  />
</template>

<script setup>
import { ref, watch, computed, nextTick, onMounted, onBeforeUnmount } from 'vue'
import { useI18n } from 'vue-i18n'
import AppDialog from './ui/AppDialog.vue'
import { useToast } from '../services/toast.js'
import { useConfirm, confirmDiscard } from '../services/confirm.js'
import { onBeforeRouteLeave, onBeforeRouteUpdate } from 'vue-router'
import api from '../services/api.js'
import { coverUrl, coverFallbackExhausted } from '../utils/covers.js'
import { colorFor } from '../utils/tagColors.js'
import GeneratedCover from './GeneratedCover.vue'
import BookActions from './book/BookActions.vue'
import BookCoverPanel from './book/BookCoverPanel.vue'
import BookEditionRows from './book/BookEditionRows.vue'
import GroupedFold from './ui/GroupedFold.vue'
import BookPageBar from './book/BookPageBar.vue'
import BookPublicReview from './book/BookPublicReview.vue'
import BookRateBlock from './book/BookRateBlock.vue'
import { useBookReading } from './book/useBookReading.js'
import IconButton from './form/IconButton.vue'
import BookView from './book/BookView.vue'
import BookEditForm from './book/BookEditForm.vue'
import ReadingPanel from './book/ReadingPanel.vue'
import BookCommunity from './book/BookCommunity.vue'
import BookCollection from './book/BookCollection.vue'
import ReviewEditor from './review/ReviewEditor.vue'
import AddToListDialog from './list/AddToListDialog.vue'
import GroupedList from './ui/GroupedList.vue'
import GroupedRow from './ui/GroupedRow.vue'
import PopupMenu from './ui/PopupMenu.vue'
import { statusOf } from '../utils/readingStatus.js'
import { openStory } from '../services/story.js'
import { storyOf } from '../utils/bookStory.js'
import { fromApiDate } from '../utils/dates.js'
import { isFullPreview } from '../utils/bookPreview.js'
import { routeTitle, setOverlayTitle } from '../services/pageTitle.js'
import { useIsPhone } from '../composables/useIsPhone.js'
import { useRoute } from 'vue-router'

/**
 * Livro aberto: visualização (BookView + BookCommunity) ou edição
 * (BookEditForm, o mesmo formulário do Novo livro).
 */
const { t } = useI18n()
const props = defineProps({
  modelValue: Boolean,
  bookId: { type: Number, default: null },
  isReadOnly: { type: Boolean, default: false },
  // Dono da biblioteca pública; obrigatório quando isReadOnly for true.
  ownerUsername: { type: String, default: '' },
  // cover_version de quem abriu (card da lista), usado até o livro carregar
  coverVersion: { type: [Number, null], default: undefined },
  // Aberto pela URL (?book=): o voltar do navegador já fecha pelo router
  inUrl: { type: Boolean, default: false },
  // O livro do card que abriu. Item completo (utils/bookPreview.js): a tela
  // abre pronta e a API só confirma; senão, título e autores enquanto carrega
  preview: { type: Object, default: null }
})

const emit = defineEmits(['update:modelValue', 'updated', 'deleted'])
const toast = useToast()
const confirm = useConfirm()
const phone = useIsPhone()
const route = useRoute()

// "‹ Biblioteca": o nome da tela de onde o livro foi aberto
const backLabel = computed(() => routeTitle(route) || t('common.back'))

const visible = ref(props.modelValue)
const loading = ref(true)
const loadFailed = ref(false)
const isEditing = ref(false)
const addToListOpen = ref(false)

// Menu "⋯" ao lado de Editar: Listas e Excluir
const moreMenu = ref(null)
const moreItems = computed(() => [
  { label: t('lists.addToShort'), icon: 'pi pi-list', command: () => { addToListOpen.value = true } },
  { separator: true },
  { label: t('bookDialog.deleteShort'), icon: 'pi pi-trash', danger: true, command: deleteBook }
])

function emptyBook() {
  // authors: texto para exibir; authorNames: a lista que é editada e salva.
  return { title: '', authors: '', authorNames: [], publisher: '', tags: '', isbn: '', isbnValid: true, rating: null, read_date: null, reading_status: null, started_at: null, series: '', series_index: null, notes: '', pubdate: null, page_count: null, read_count: 0, current_page: null, progress_percent: null, review: null }
}

const book = ref(emptyBook())

// Status, painel de leituras e nota (sem o modo de edição)
const { readSaving, ratingSaving, changeStatus, quickRate, onReadingChanged, refreshReadingFields } =
  useBookReading({ book, bookId: () => props.bookId, applyResponse, emit })

// Livro do dono carregado: Editar, ⋯ e os painéis de leitura, resenha e coleção
const ownerReady = computed(() => !props.isReadOnly && !loading.value && !loadFailed.value)

// Nota e resenha pedem para abrir enquanto o livro não foi lido
const isRead = computed(() => statusOf(book.value) === 'read')
const opinionOpen = ref(false)
const opinionEl = ref(null)
const editionOpen = ref(false)
const editionValue = computed(() => [book.value.publisher, book.value.pubdate?.getFullYear()].filter(Boolean).join(', '))

/** "Terminei": a nota e a resenha tomam o lugar do progresso e recebem o foco. */
async function finishReading() {
  await changeStatus('read')
  await nextTick()
  if (isRead.value) opinionEl.value?.focus({ preventScroll: true })
}

function shareBook() {
  const { title, authors, rating } = book.value
  openStory(storyOf({ id: props.bookId, title, authors, rating, coverVersion: currentCoverVersion.value }, reviewEditor.value?.review))
}

/** Abre a edição já no campo da anotação. */
async function editNotes() {
  await editMode()
  await nextTick()
  editForm.value?.focusNotes()
}

function previewBook() {
  const base = emptyBook()
  if (!props.preview) return base
  return { ...base, title: props.preview.title || '', authors: props.preview.authors || '' }
}

// Versão da capa: a do livro carregado; antes disso, a do card que abriu
const currentCoverVersion = computed(() =>
  book.value.cover_version !== undefined ? book.value.cover_version : props.coverVersion)
const displayCoverUrl = computed(() => coverUrl(props.bookId, currentCoverVersion.value))

// Sem imagem: capa desenhada e fundo na cor do livro, em vez do quadro cinza.
const coverFailed = ref(false)
watch(displayCoverUrl, () => { coverFailed.value = false })
const coverMissing = computed(() => !displayCoverUrl.value || coverFailed.value)

function onCoverError(event) {
  if (coverFallbackExhausted(event)) coverFailed.value = true
}

function deleteBook() {
  confirm.require({
    message: t('bookDialog.confirmDelete'),
    header: t('bookDialog.confirm'),
    icon: 'pi pi-exclamation-triangle',
    acceptClass: 'btn-rounded btn-danger',
    rejectClass: 'btn-text btn-secondary',
    acceptLabel: t('bookDialog.delete'),
    rejectLabel: t('bookDialog.cancel'),
    accept: async () => {
      try {
        await api.deleteBook(props.bookId)
        visible.value = false
        emit('deleted', props.bookId)
        toast.add({ severity: 'success', detail: t('bookDialog.bookDeleted'), life: 3000 })
      } catch (error) {
        toast.add({ severity: 'error', detail: error.message || t('bookDialog.deleteFailed'), life: 4000 })
      }
    }
  })
}

async function editMode() {
  if (loading.value || loadFailed.value) return
  // Aberto com os dados do card: a edição espera os do servidor (a anotação
  // não vem na lista e salvar sem ela a apagaria)
  if (!confirmed.value) await (pendingLoad ?? loadBookData())
  if (confirmed.value && visible.value && await leaveDrafts()) isEditing.value = true
}

/** Fora de "Lendo" o progresso some, com o comentário que estiver sendo escrito. */
async function chooseStatus(status) {
  if (readingPanel.value?.isDirty() && !(await confirmDiscard(t))) return
  readingPanel.value?.discard()
  await changeStatus(status)
}

function closeDialog() {
  isEditing.value = false
  visible.value = false
}

/**
 * Alterações não salvas (edição do livro, resenha ou comentário da leitura
 * sendo escritos): Esc, Cancelar, X, clique fora e o voltar do navegador
 * perguntam antes de descartar. Resolve true quando pode fechar.
 */
const editForm = ref(null)
const reviewEditor = ref(null)
const readingPanel = ref(null)

async function confirmLeave() {
  if (!isEditing.value) return leaveDrafts()
  if (editForm.value && !(await editForm.value.confirmLeave())) return false
  isEditing.value = false
  return true
}

/** Textos em escrita na visualização. Descarta ao sair: não pergunta de novo quando a URL mudar. */
async function leaveDrafts() {
  const parts = [reviewEditor.value, readingPanel.value].filter(Boolean)
  if (parts.some(part => part.isDirty()) && !(await confirmDiscard(t))) return false
  parts.forEach(part => part.discard())
  return true
}

async function requestClose() {
  if (await confirmLeave()) visible.value = false
}

async function leaveEditing() {
  if (editForm.value && !(await editForm.value.confirmLeave())) return
  isEditing.value = false
}

// Voltar do navegador (fecha o livro ou sai da tela) com algo mudado
const routeGuard = () => (visible.value ? confirmLeave() : true)
onBeforeRouteLeave(routeGuard)
onBeforeRouteUpdate(routeGuard)

function onSaved({ book: saved, coverChanged }) {
  applyResponse(saved)
  isEditing.value = false
  refreshReadingFields()
  emit('updated', { book: { ...saved, book_id: props.bookId }, coverChanged })
}

function applyResponse(data) {
  if (!data) return
  book.value = {
    title: data.title || '',
    authors: data.authors || '',
    authorNames: Array.isArray(data.author_names) ? data.author_names : (data.authors ? [data.authors] : []),
    isbn: data.isbn || '',
    isbnValid: data.isbn_valid !== false,
    rating: data.rating ?? null,
    publisher: data.publisher_name || data.publisher || '',
    tags: data.tags || '',
    read_date: fromApiDate(data.read_date),
    reading_status: data.reading_status ?? null,
    series: data.series || '',
    series_index: data.series_index ?? null,
    notes: data.notes || '',
    started_at: fromApiDate(data.started_at),
    pubdate: fromApiDate(data.publication_date),
    page_count: data.page_count ?? null,
    read_count: data.read_count ?? (data.read_date ? 1 : 0),
    current_page: data.current_page ?? null,
    progress_percent: data.progress_percent ?? null,
    // Só na biblioteca pública de outra pessoa (a do dono carrega no ReviewEditor)
    review: data.review ?? null,
    cover_version: data.cover_version
  }
}

// O que está na tela já veio da API deste livro (não só do card)
const confirmed = ref(false)
let pendingLoad = null

function loadBookData() {
  pendingLoad = fetchBook().finally(() => { pendingLoad = null })
  return pendingLoad
}

async function fetchBook() {
  if (!props.bookId) return

  const ready = !props.isReadOnly && isFullPreview(props.preview)
  loading.value = !ready
  loadFailed.value = false
  if (ready && !book.value.title) applyResponse(props.preview)
  else if (!book.value.title) book.value = previewBook()

  try {
    const response = props.isReadOnly
      ? await api.getPublicBook(props.ownerUsername, props.bookId)
      : await api.getBookById(props.bookId)

    // Status ou nota mudados enquanto carregava: valem os da pessoa
    if (readSaving.value || ratingSaving.value) book.value.notes = response.notes || ''
    else applyResponse(response)
    confirmed.value = true
  } catch {
    if (ready) {
      // Fica o que o card já mostrava; a edição tenta carregar de novo
      toast.add({ severity: 'warn', detail: t('bookDialog.couldNotLoad'), life: 3000 })
      return
    }
    // Sem os dados reais a edição fica bloqueada: antes dava para salvar
    // "Erro ao carregar" por cima do título verdadeiro.
    loadFailed.value = true
    book.value = emptyBook()
    toast.add({ severity: 'warn', detail: t('bookDialog.couldNotLoad'), life: 3000 })
  } finally {
    loading.value = false
  }
}

watch(() => props.modelValue, (val) => { visible.value = val })
watch(visible, (val) => emit('update:modelValue', val))

// Título da aba com o livro aberto: "Duna · Biblioteca · Librishelf"
watch([visible, () => book.value.title], ([open, title]) => {
  setOverlayTitle(open && title ? title : '')
})

/**
 * Atalhos com o livro aberto: E edita; Esc na edição volta para a
 * visualização (fora dela, o próprio <dialog> fecha). Só vale se este for o
 * diálogo de cima (uma confirmação aberta por cima tem a vez) e não se a
 * pessoa estiver digitando.
 */
const shell = ref(null)

function isTyping(target) {
  return Boolean(target?.closest?.('input, textarea, select, [contenteditable=""], [contenteditable="true"]'))
}

function isTopDialog() {
  const open = document.querySelectorAll('dialog[open]')
  return open.length > 0 && open[open.length - 1] === shell.value?.closest('dialog')
}

function onKeydown(event) {
  if (!visible.value || event.defaultPrevented || !isTopDialog()) return
  if (event.ctrlKey || event.metaKey || event.altKey) return

  // Esc com uma lista aberta (seletor, menu) fecha só a lista
  if (event.key === 'Escape' && isEditing.value && !document.querySelector('[popover="auto"]:popover-open')) {
    event.preventDefault()
    leaveEditing()
    return
  }

  if ((event.key === 'e' || event.key === 'E') && !isEditing.value && !props.isReadOnly && !isTyping(event.target)) {
    event.preventDefault()
    editMode()
  }
}

onMounted(() => {
  if (visible.value) loadBookData()
  window.addEventListener('keydown', onKeydown)
})

onBeforeUnmount(() => {
  setOverlayTitle('')
  window.removeEventListener('keydown', onKeydown)
})
</script>

<style scoped>
.dialog-shell {
  position: relative;
  display: flex;
  flex-direction: column;
  min-height: 0;
  max-height: min(92vh, 860px);
}

.close-btn {
  position: absolute;
  top: 1rem;
  right: 1rem;
  z-index: 10;
}

.dialog-body {
  display: flex;
  flex-direction: row;
  min-height: 440px;
  max-height: inherit;
  position: relative;
  width: 100%;
  background-color: var(--bg-app);
}

/* O mesmo conteúdo do celular: fundo agrupado e os grupos em cards */
.details-section {
  position: relative;
  flex: 1.5;
  padding: 2.5rem;
  background-color: var(--bg-app);
  color: var(--text-primary);
  display: flex;
  flex-direction: column;
  gap: var(--space-5);
  overflow-y: auto;
  overscroll-behavior: contain;
  max-height: inherit;
}

.opinion {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
}

.opinion:focus {
  outline: none;
}

/* Capa grande à esquerda (BookCoverPanel) a partir de 1024 px; abaixo, a
   capa pequena ao lado do título e a faixa desfocada atrás do topo */
.mini-cover,
.cover-band {
  display: none;
}

@media (max-width: 1023.98px) {
  .dialog-shell {
    max-height: calc(100dvh - 2rem);
  }

  .close-btn {
    top: 0.75rem;
    right: 0.75rem;
  }

  .dialog-body {
    flex-direction: column;
    min-height: 0;
  }

  .details-section {
    flex: 1;
    min-height: 0;
    max-height: none;
    padding: var(--space-7) var(--space-5) var(--space-5);
  }

  .details-section > :not(.cover-band) {
    position: relative;
  }

  .cover-band {
    display: block;
    position: absolute;
    top: 0;
    right: 0;
    left: 0;
    height: 19rem;
    overflow: hidden;
    /* Como a capa desenhada (GeneratedCover): a cor escurecida, bem diluída */
    background: color-mix(in srgb, color-mix(in srgb, var(--cover-color, var(--bg-hover)) 55%, #000) 20%, var(--bg-app));
  }

  /* Desfoca a capa num quarto do tamanho e amplia: a mesma mancha de cor com
     1/16 dos pixels para desfocar (32 px = 8 px × 4) */
  .cover-band img {
    position: absolute;
    top: 37.5%;
    left: 37.5%;
    width: 25%;
    height: 25%;
    object-fit: cover;
    opacity: 0.45;
    filter: blur(8px) saturate(1.4);
    transform: scale(4.8);
  }

  .mini-cover {
    display: block;
    flex: none;
    width: 112px;
    aspect-ratio: 2 / 3;
    border-radius: var(--radius-sm);
    overflow: hidden;
    background: var(--bg-hover);
    box-shadow: var(--shadow-2);
  }

  .mini-cover img {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
}

/* Celular: o livro abre em tela cheia (AppDialog page), com "‹ Biblioteca"
   e Editar/⋯ numa barra no topo; a capa pequena é a que viaja do card
   (data-shared-cover) e o resto rola embaixo. */
@media (max-width: 639.98px) {
  .dialog-shell {
    height: 100dvh;
    max-height: 100dvh;
  }

  .cover-band {
    height: calc(var(--safe-top, 0px) + 19rem);
  }

  .dialog-body {
    flex: 1;
    min-height: 0;
  }

  /* Começa abaixo dos botões de vidro da BookPageBar (flutuantes); embaixo,
     o espaço da barra de abas, que fica por cima do livro */
  .details-section {
    padding: calc(var(--safe-top, 0px) + var(--space-2) + 44px + var(--space-5)) var(--space-4) calc(var(--space-7) + var(--tab-bar-height, var(--safe-bottom, 0px)));
  }
}
</style>
