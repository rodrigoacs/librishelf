<template>
  <BookFormShell
    :heading-id="`${idPrefix}-heading`"
    :title="isCreate ? t('home.addBook') : t('bookForm.editTitle')"
    @submit.prevent="submit"
  >
    <template
      v-if="isCreate"
      #header
    >
      <button
        type="button"
        class="link-btn tall back-btn"
        @click="requestBack"
      >
        <i
          class="pi pi-chevron-left"
          aria-hidden="true"
        ></i>
        {{ t('bookSearch.back') }}
      </button>
    </template>

    <div class="form-scroll">
      <aside class="cover-column">
        <CoverDrop
          :id="`${idPrefix}-cover`"
          :image-url="coverPreview"
          :caption="coverCaption"
          :error="errors.cover"
          @select="onCoverSelect"
        />
      </aside>

      <div class="fields-column">
        <TextField
          :id="`${idPrefix}-title`"
          v-model="form.title"
          class="f-title"
          :label="t('bookForm.title')"
          :error="errors.title"
          maxlength="500"
          required
          large
        />

        <AuthorsInput
          v-model="form.authorNames"
          class="f-authors"
          :input-id="`${idPrefix}-authors`"
          :label="t('bookForm.authors')"
          :error="errors.authors"
          required
        />

        <TextField
          :id="`${idPrefix}-isbn`"
          v-model="form.isbn"
          :label="t('bookForm.isbn')"
          inputmode="numeric"
          :error="errors.isbn"
          maxlength="32"
        />

        <BookAboutFields
          v-model:publisher="form.publisher"
          v-model:pubdate="form.pubdate"
          v-model:series="form.series"
          v-model:series-index="form.series_index"
          v-model:page-count="form.pageCount"
          v-model:tags="form.tags"
          :id-prefix="idPrefix"
          :errors="errors"
        />

        <BookReadingFields
          v-model:status="status"
          v-model:status-date="statusDate"
          v-model:rating="form.rating"
          v-model:notes="form.notes"
          :id-prefix="idPrefix"
          :errors="errors"
        />
      </div>
    </div>

    <template #footer>
      <AppButton
        type="button"
        :label="t('common.cancel')"
        class="btn-text btn-secondary"
        :disabled="saving"
        @click="requestCancel"
      />
      <AppButton
        type="submit"
        :label="isCreate ? t('bookForm.submitCreate') : t('bookForm.submitEdit')"
        :icon="isCreate ? 'pi pi-plus' : 'pi pi-check'"
        class="btn-primary"
        :loading="saving"
      />
    </template>
  </BookFormShell>
</template>

<script setup>
import { scrollBehavior } from '../../utils/motion.js'
import { computed, nextTick, reactive, ref, watch, onBeforeUnmount } from 'vue'
import { useI18n } from 'vue-i18n'
import AppButton from '../ui/AppButton.vue'
import { useCreateBook } from '../../composables/useCreateBook.js'
import { useToast } from '../../services/toast.js'
import { useConfirm, confirmDiscard } from '../../services/confirm.js'
import { formSnapshot, hasChanges } from '../../utils/formState.js'
import api from '../../services/api.js'
import AuthorsInput from '../AuthorsInput.vue'
import TextField from '../form/TextField.vue'
import CoverDrop from '../form/CoverDrop.vue'
import BookFormShell from './BookFormShell.vue'
import BookAboutFields from './BookAboutFields.vue'
import BookReadingFields from './BookReadingFields.vue'
import { toApiDate } from '../../utils/dates.js'
import { statusOf } from '../../utils/readingStatus.js'
import { validateImageFile, createPreviewHandle } from '../../utils/files.js'
import { coverUrl } from '../../utils/covers.js'
import { fieldErrorFromApi, FIELD_ORDER } from '../../utils/bookFormErrors.js'
import { blankBookForm, updateBookPayload, validateBookForm } from '../../utils/bookForm.js'

/**
 * Formulário de livro completo: preencher à mão um livro novo ou editar.
 *   mode="create": começa do `draft` da busca (BookQuickAdd), se houver
 *   mode="edit":   PUT /library/:id (+ status e capa, se mudaram)
 * Emite 'saved' com o resultado, 'cancel' e 'back' (voltar à busca).
 *
 * Seções: BookAboutFields ("Sobre o livro") e BookReadingFields ("Sua
 * leitura"). Regras sem Vue (validação, corpo do envio) em utils/bookForm.js.
 */
const props = defineProps({
  mode: { type: String, default: 'create' },
  bookId: { type: Number, default: null },
  // Livro no formato do BookDialog (authorNames, read_date, pubdate…)
  initial: { type: Object, default: null },
  // Versão da capa atual (cache-buster), só na edição
  coverVersion: { type: [Number, null], default: undefined },
  idPrefix: { type: String, default: 'book-form' },
  // Pergunta antes de salvar (usado na edição)
  confirmMessage: { type: String, default: '' },
  // Novo livro: o que a busca achou ({ form, status, statusDate, openLibrary })
  draft: { type: Object, default: null }
})

const emit = defineEmits(['saved', 'cancel', 'back'])
const { t } = useI18n()
const toast = useToast()
const confirm = useConfirm()
const createBook = useCreateBook()

const isCreate = computed(() => props.mode === 'create')

const form = reactive(blankBookForm())
const status = ref('none')
const statusDate = ref(null)
const initialStatus = ref('none')
const initialStatusDate = ref(null)
const errors = reactive({})
const saving = ref(false)

function load() {
  const source = props.initial || {}
  Object.assign(form, blankBookForm(), {
    title: source.title || '',
    authorNames: [...(source.authorNames || [])],
    publisher: source.publisher || '',
    tags: source.tags || '',
    isbn: source.isbn || '',
    pubdate: source.pubdate ? new Date(source.pubdate) : null,
    rating: source.rating ?? null,
    series: source.series || '',
    series_index: source.series_index ?? '',
    notes: source.notes || '',
    pageCount: source.page_count ? String(source.page_count) : ''
  })
  initialStatus.value = statusOf(source)
  status.value = initialStatus.value
  const date = initialStatus.value === 'read' ? source.read_date : initialStatus.value === 'reading' ? source.started_at : null
  initialStatusDate.value = date ? new Date(date) : null
  statusDate.value = initialStatusDate.value
  if (isCreate.value && props.draft) {
    Object.assign(form, props.draft.form)
    status.value = props.draft.status
    statusDate.value = props.draft.statusDate
  }
  clearErrors()
  clearCover()
  initialSnapshot = currentSnapshot()
}

// Alterações não salvas

// O que a pessoa pode mudar; comparado com o valor ao abrir (utils/formState.js)
let initialSnapshot = null
function currentState() {
  return { ...form, status: status.value, statusDate: statusDate.value, cover: selectedFile.value }
}
function currentSnapshot() {
  return formSnapshot(currentState())
}
function isDirty() {
  return hasChanges(initialSnapshot, currentState())
}

/**
 * Sair sem salvar (Cancelar, Esc, X, voltar do navegador): se algo mudou,
 * pergunta "Descartar alterações?". Resolve true quando pode sair.
 */
async function confirmLeave() {
  if (saving.value || !isDirty()) return true
  return confirmDiscard(t)
}

async function requestCancel() {
  if (await confirmLeave()) emit('cancel')
}

async function requestBack() {
  if (await confirmLeave()) emit('back')
}

function clearErrors() {
  Object.keys(errors).forEach(key => { delete errors[key] })
}

// Capa

const selectedFile = ref(null)
const preview = createPreviewHandle()
const filePreviewUrl = ref('')

function clearCover() {
  selectedFile.value = null
  filePreviewUrl.value = ''
  preview.clear()
}

function onCoverSelect(file) {
  const problem = validateImageFile(file)
  if (problem) {
    errors.cover = t(problem.key, problem.params || {})
    return
  }
  delete errors.cover
  selectedFile.value = file
  filePreviewUrl.value = preview.set(file)
}

// As chaves e a capa achadas na busca só valem enquanto o ISBN for o mesmo
const openLibrary = computed(() => (
  props.draft?.openLibrary && props.draft.form.isbn === form.isbn.trim() ? props.draft.openLibrary : null
))

const coverPreview = computed(() => {
  if (filePreviewUrl.value) return filePreviewUrl.value
  if (openLibrary.value?.coverId) return api.isbnCoverUrl(openLibrary.value.coverId)
  // Sem capa (cover_version null): mostra o espaço vazio de "enviar capa"
  if (!isCreate.value && props.bookId) return coverUrl(props.bookId, props.coverVersion) || ''
  return ''
})

const coverCaption = computed(() => {
  if (selectedFile.value) return selectedFile.value.name
  if (openLibrary.value?.coverId) return t('bookForm.cover.fromIsbn')
  return ''
})

onBeforeUnmount(() => preview.clear())

// Validação

watch(() => form.isbn, () => { delete errors.isbn })
watch(() => form.title, () => { delete errors.title })
watch(() => form.authorNames, () => { delete errors.authors })
watch(() => form.series_index, () => { delete errors.seriesIndex })
watch(() => form.pageCount, () => { delete errors.pageCount })
watch(() => form.pubdate, () => { delete errors.pubDate })
watch([status, statusDate], () => { delete errors.statusDate })

function validate() {
  clearErrors()
  const found = validateBookForm(form, { status: status.value, statusDate: statusDate.value })
  for (const [field, key] of Object.entries(found)) errors[field] = t(key)
  return Object.keys(errors).length === 0
}

const FIELD_IDS = {
  isbn: 'isbn',
  title: 'title',
  authors: 'authors',
  publisher: 'publisher',
  pubDate: 'pubdate',
  series: 'series',
  seriesIndex: 'volume',
  pageCount: 'pages',
  tags: 'tags',
  statusDate: 'status-date',
  rating: 'rating-label',
  notes: 'notes',
  cover: 'cover'
}

async function focusFirstError() {
  await nextTick()
  const first = FIELD_ORDER.find(key => errors[key])
  if (!first) return
  const el = document.getElementById(`${props.idPrefix}-${FIELD_IDS[first]}`)
  el?.focus({ preventScroll: true })
  el?.scrollIntoView({ block: 'center', behavior: scrollBehavior() })
}

// Quem veio anotar cai direto no campo (livro aberto → "Anotar algo desta leitura")
function focusNotes() {
  const el = document.getElementById(`${props.idPrefix}-notes`)
  el?.focus({ preventScroll: true })
  el?.scrollIntoView({ block: 'center' })
}

// Salvar

function readDateToSend() {
  if (status.value === 'read') return toApiDate(statusDate.value || new Date())
  // Releitura: "Lendo" num livro já lido mantém a data antiga
  if (status.value === 'reading' && props.initial?.read_date) return toApiDate(props.initial.read_date)
  return null
}

function statusChanged() {
  if (status.value !== initialStatus.value) return true
  return status.value !== 'none' && status.value !== 'want' &&
    toApiDate(statusDate.value) !== toApiDate(initialStatusDate.value)
}

async function submit() {
  if (saving.value) return
  if (!validate()) {
    focusFirstError()
    return
  }
  if (clearsHistory() && !(await askConfirm(t('history.clearMessage', { n: historyCount() }), t('history.clearTitle')))) return
  if (props.confirmMessage && !(await askConfirm())) return

  saving.value = true
  try {
    if (isCreate.value) await create()
    else await update()
  } catch (error) {
    const fieldError = fieldErrorFromApi(error, t)
    if (fieldError) {
      errors[fieldError.field] = fieldError.message
      focusFirstError()
    } else {
      toast.add({ severity: 'error', detail: error.message || t('book.toast_error'), life: 5000 })
    }
  } finally {
    saving.value = false
  }
}

// Leituras registradas (concluídas + a em andamento) do livro sendo editado
function historyCount() {
  const source = props.initial || {}
  return (source.read_count || 0) + (source.reading_status === 'reading' ? 1 : 0)
}

// Trocar para "Quero ler"/nenhum apaga o histórico: com mais de uma leitura, pergunta
function clearsHistory() {
  return !isCreate.value && (status.value === 'none' || status.value === 'want') &&
    status.value !== initialStatus.value && historyCount() > 1
}

function askConfirm(message = props.confirmMessage, header = t('bookDialog.confirm')) {
  return new Promise(resolve => {
    confirm.require({
      message,
      header,
      icon: 'pi pi-exclamation-circle',
      acceptClass: 'btn-primary',
      rejectClass: 'btn-text btn-secondary',
      acceptLabel: t('bookDialog.save'),
      rejectLabel: t('bookDialog.cancel'),
      accept: () => resolve(true),
      reject: () => resolve(false),
      onHide: () => resolve(false)
    })
  })
}

async function applyStatus(bookId) {
  const date = status.value === 'reading' || status.value === 'read' ? toApiDate(statusDate.value) : undefined
  return api.setReadingStatus(bookId, status.value, date || undefined)
}

async function create() {
  emit('saved', await createBook({
    form,
    status: status.value,
    statusDate: statusDate.value,
    openLibrary: openLibrary.value,
    cover: selectedFile.value
  }))
}

async function update() {
  const response = await api.updateBook(props.bookId, updateBookPayload(form, { readDate: readDateToSend() }))
  const book = { ...response.book }

  if (statusChanged() && status.value !== 'read' || (status.value === 'read' && initialStatus.value !== 'read' && initialStatus.value !== 'none')) {
    const result = await applyStatus(props.bookId)
    book.read_date = result.readDate
    book.started_at = result.startedAt
    book.reading_status = result.status === 'want' || result.status === 'reading' ? result.status : null
  }

  let coverChanged = false
  if (selectedFile.value) {
    const data = new FormData()
    data.append('coverImage', selectedFile.value)
    const cover = await api.updateCover(props.bookId, data)
    // Versão nova: a URL muda (?v=) e a capa nova aparece sem cache velho
    book.cover_version = cover?.coverVersion ?? book.cover_version
    coverChanged = true
  }

  toast.add({ severity: 'success', detail: t('bookDialog.changesSaved'), life: 3000 })
  emit('saved', { book, coverChanged })
}

// Carrega o livro depois de tudo declarado (load usa capa e busca por ISBN)
watch(() => props.initial, load, { immediate: true })

defineExpose({ focusNotes, isDirty, confirmLeave })
</script>

<style scoped>
.form-scroll {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  display: grid;
  grid-template-columns: 220px minmax(0, 1fr);
  gap: var(--space-7);
  padding: var(--space-6) var(--space-7);
}

.cover-column {
  position: sticky;
  top: 0;
  align-self: start;
}

.fields-column {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
  min-width: 0;
}

.back-btn {
  gap: var(--space-1);
}

@media (max-width: 1023.98px) {
  .form-scroll {
    grid-template-columns: minmax(0, 1fr);
    gap: var(--space-5);
    padding: var(--space-5) var(--space-5) var(--space-4);
  }

  /* Capa compacta no topo: o formulário começa logo abaixo */
  .cover-column {
    position: static;
  }
}

/* Celular (folha de baixo): capa pequena ao lado do título e dos autores,
   como no trailer. */
@media (max-width: 639.98px) {
  .form-scroll {
    grid-template-columns: 76px minmax(0, 1fr);
    gap: var(--space-4) var(--space-3);
    padding: var(--space-1) var(--space-4) var(--space-4);
    overscroll-behavior: contain;
  }

  .fields-column {
    display: contents;
  }

  .fields-column > * {
    grid-column: 1 / -1;
    order: 6;
  }

  .cover-column {
    grid-column: 1;
    grid-row: span 2;
    order: 3;
  }

  .fields-column > .f-title,
  .fields-column > .f-authors {
    grid-column: 2;
    order: 4;
    min-width: 0;
  }

  .fields-column > .f-authors {
    order: 5;
  }

  /* Só a miniatura: o texto de ajuda continua para o leitor de tela */
  .cover-column :deep(.field-hint) {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip: rect(0, 0, 0, 0);
  }
}
</style>
