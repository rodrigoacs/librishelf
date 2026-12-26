<template>
  <section
    class="reading-panel"
    aria-labelledby="reading-panel-title"
  >
    <h3
      id="reading-panel-title"
      class="sr-only"
    >{{ t('history.panelTitle') }}</h3>

    <!-- Lendo: a página e as duas ações vêm antes de tudo -->
    <div
      v-if="status === 'reading'"
      class="progress-card"
    >
      <ReadingProgress
        ref="progressRef"
        :book-id="bookId"
        :title="book.title"
        :page-count="book.page_count ?? null"
        :current-page="book.current_page ?? null"
        :progress-percent="book.progress_percent ?? null"
        :own-button="false"
        headline
        @saved="onProgressSaved"
        @closed="focusUpdate"
      />
      <div
        v-if="!progressRef?.editing"
        class="progress-actions"
      >
        <AppButton
          ref="updateBtn"
          :label="t('progress.update')"
          class="btn-primary update-btn"
          @click="progressRef?.startEditing()"
        />
        <AppButton
          :label="t('home.finished')"
          class="btn-secondary"
          :loading="finishing"
          @click="emit('finish')"
        />
      </div>
    </div>

    <!-- Lido: a nota e a resenha (slot) vêm primeiro; antes disso, por último.
         A chave move os blocos de lugar sem recriar (a resenha em escrita fica) -->
    <template
      v-for="part in parts"
      :key="part"
    >
      <slot
        v-if="part === 'opinion'"
        name="opinion"
      ></slot>
      <div
        v-else
        class="readings-block"
      >
        <GroupedList>
          <GroupedRow
            :label="notesLabel"
            icon="pi pi-pencil"
            interactive
            @click="emit('notes')"
          />
          <GroupedRow
            :label="t('history.title')"
            icon="pi pi-history"
            :value="totalCount ? String(totalCount) : ''"
            :trail-icon="historyOpen ? 'pi pi-chevron-down' : 'pi pi-chevron-right'"
            interactive
            :aria-expanded="historyOpen ? 'true' : 'false'"
            aria-controls="reading-history"
            @click="toggleHistory"
          />
          <GroupedRow
            v-if="status === 'read'"
            :label="t('history.startReread')"
            icon="pi pi-refresh"
            action
            :loading="busy === 'again'"
            :disabled="busy === 'again'"
            @click="readAgain"
          />
        </GroupedList>

        <div
          v-show="historyOpen"
          id="reading-history"
          class="history"
        >
          <div class="history-body">
            <p
              v-if="loadingList"
              class="muted"
            >{{ t('history.loading') }}</p>
            <p
              v-else-if="loadError"
              class="muted error"
            >{{ loadError }}</p>

            <ol
              v-else-if="readings.length"
              class="readings"
            >
              <li
                v-for="item in readings"
                :key="item.id"
                class="reading"
              >
                <template v-if="editingId !== item.id">
                  <div class="reading-main">
                    <span class="nth">
                      {{ t('history.nth', { n: ordinal(item) }) }}
                      <span
                        v-if="duration(item)"
                        class="duration"
                      >· {{ t('history.days', { n: duration(item) }, duration(item)) }}</span>
                    </span>
                    <span class="dates">{{ describe(item) }}</span>
                    <StarRating
                      v-if="item.finishedOn"
                      :model-value="item.rating"
                      size="sm"
                      :label="t('history.ratingFor', { n: ordinal(item) })"
                      :disabled="busy === item.id"
                      @update:model-value="value => saveRating(item, value)"
                    />
                  </div>
                  <div class="reading-actions">
                    <IconButton
                      icon="pi pi-pencil"
                      :label="t('history.edit', { n: ordinal(item) })"
                      title
                      @click="startEdit(item)"
                    />
                    <IconButton
                      icon="pi pi-trash"
                      :label="t('history.delete', { n: ordinal(item) })"
                      title
                      @click="askDelete(item)"
                    />
                  </div>
                </template>

                <ReadingEditor
                  v-else
                  :id-prefix="`reading-${item.id}`"
                  :reading="item"
                  :saving="busy === item.id"
                  :error="formError"
                  @save="fields => saveEdit(item, fields)"
                  @cancel="cancelEdit"
                />
              </li>
            </ol>
            <p
              v-else
              class="muted"
            >{{ t('history.empty') }}</p>

            <ReadingEditor
              v-if="adding"
              id-prefix="reading-new"
              :saving="busy === 'add'"
              :error="formError"
              require-finish
              @save="saveNew"
              @cancel="cancelEdit"
            />
            <button
              v-else-if="!loadingList && !loadError"
              type="button"
              class="add-btn"
              @click="startAdd"
            >
              <i
                class="pi pi-plus"
                aria-hidden="true"
              ></i>
              {{ t('history.addPast') }}
            </button>
          </div>
        </div>

        <ReadingUpdates
          ref="updatesRef"
          :book-id="bookId"
          :page-count="book.page_count ?? null"
        />
      </div>
    </template>
  </section>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import AppButton from '../ui/AppButton.vue'
import IconButton from '../form/IconButton.vue'
import StarRating from '../StarRating.vue'
import ReadingProgress from './ReadingProgress.vue'
import ReadingUpdates from './ReadingUpdates.vue'
import GroupedList from '../ui/GroupedList.vue'
import GroupedRow from '../ui/GroupedRow.vue'
import ReadingEditor from './ReadingEditor.vue'
import api from '../../services/api.js'
import { useToast } from '../../services/toast.js'
import { useConfirm } from '../../services/confirm.js'
import { fromApiDate, toApiDate } from '../../utils/dates.js'
import { focusNext } from '../../utils/focusNext.js'
import { statusOf } from '../../utils/readingStatus.js'

/**
 * Leituras do livro aberto (dono): progresso da leitura em andamento,
 * anotação, "Ler de novo" e o histórico (cada leitura com datas e nota
 * opcional, editável). O slot `opinion` é a nota e a resenha. Emite "finish"
 * (Terminei) e "notes" (abrir a anotação) para o BookDialog.
 * Emite "changed" com o que mudou no livro (read_date, started_at,
 * reading_status, read_count, current_page, progress_percent, page_count).
 */
const props = defineProps({
  bookId: { type: Number, required: true },
  book: { type: Object, required: true },
  // Status sendo salvo pelo BookDialog (Terminei)
  finishing: { type: Boolean, default: false }
})
const emit = defineEmits(['changed', 'finish', 'notes'])
const { t, locale } = useI18n()
const toast = useToast()
const confirm = useConfirm()

const status = computed(() => statusOf(props.book))
const readCount = computed(() => props.book.read_count ?? (props.book.read_date ? 1 : 0))
const totalCount = computed(() => (readings.value.length || readCount.value + (status.value === 'reading' ? 1 : 0)))

const readings = ref([])
const loaded = ref(false)
const loadingList = ref(false)
const loadError = ref('')
const historyOpen = ref(false)
const editingId = ref(null)
const adding = ref(false)
const formError = ref('')
const busy = ref(null)

async function load() {
  loadingList.value = true
  loadError.value = ''
  try {
    readings.value = (await api.getReadings(props.bookId)).readings
    loaded.value = true
  } catch (error) {
    loadError.value = error.message || t('history.loadError')
  } finally {
    loadingList.value = false
  }
}

const progressRef = ref(null)
const updateBtn = ref(null)
// "Atualizar" volta quando a edição fecha: o foco vai com ele
const focusUpdate = () => focusNext(updateBtn)
const updatesRef = ref(null)
const parts = computed(() => (status.value === 'read' ? ['opinion', 'readings'] : ['readings', 'opinion']))
const notesLabel = computed(() => {
  if (props.book.notes) return t('notes.edit')
  return t(status.value === 'reading' ? 'notes.writeReading' : 'notes.write')
})

// Comentário da leitura em escrita (o BookDialog pergunta antes de fechar)
defineExpose({
  isDirty: () => Boolean(progressRef.value?.isDirty()),
  discard: () => progressRef.value?.discard()
})

// A linha do histórico abre e fecha a lista
function toggleHistory() {
  historyOpen.value = !historyOpen.value
  if (historyOpen.value && !loaded.value) load()
}

// Status mudou por fora (menu de status, formulário): a lista recarrega na próxima abertura
watch(() => [props.book.read_date, props.book.started_at, props.book.reading_status], () => {
  loaded.value = false
  if (historyOpen.value) load()
})

// Numeração cronológica: a mais antiga é a 1ª
const chronological = computed(() => [...readings.value].sort((a, b) => {
  const ka = a.finishedOn || '9999-99-99'
  const kb = b.finishedOn || '9999-99-99'
  return ka === kb ? a.id - b.id : (ka < kb ? -1 : 1)
}))
const ordinal = item => chronological.value.indexOf(item) + 1

function formatDate(value) {
  const date = fromApiDate(value)
  return date ? date.toLocaleDateString(locale.value) : ''
}

// Dias de leitura (início e fim contam)
function duration(item) {
  if (!item.startedOn || !item.finishedOn) return 0
  return Math.round((fromApiDate(item.finishedOn) - fromApiDate(item.startedOn)) / 86400000) + 1
}

function describe(item) {
  if (!item.finishedOn) {
    return item.startedOn ? t('history.inProgressSince', { date: formatDate(item.startedOn) }) : t('history.inProgress')
  }
  if (item.startedOn) return t('history.fromTo', { from: formatDate(item.startedOn), to: formatDate(item.finishedOn) })
  return t('history.finishedOn', { date: formatDate(item.finishedOn) })
}

// Depois de qualquer mudança: estado do livro + contagem
function applyBookState(state) {
  if (!state) return
  const finished = readings.value.filter(r => r.finishedOn).length
  emit('changed', {
    read_date: state.readDate,
    started_at: state.startedAt,
    reading_status: state.status === 'want' || state.status === 'reading' ? state.status : null,
    read_count: loaded.value ? finished : undefined
  })
}

function onProgressSaved({ reading, pageCount, updateId }) {
  // Dentro do v-for a ref é uma lista
  if (updateId) [updatesRef.value].flat()[0]?.load()
  emit('changed', {
    current_page: reading.currentPage,
    progress_percent: reading.progressPercent,
    page_count: pageCount
  })
}

async function readAgain() {
  busy.value = 'again'
  try {
    const result = await api.setReadingStatus(props.bookId, 'reading', toApiDate(new Date()))
    emit('changed', {
      read_date: result.readDate,
      started_at: result.startedAt,
      reading_status: 'reading',
      current_page: null,
      progress_percent: null
    })
    toast.add({ severity: 'success', detail: t('history.readAgainToast'), life: 3000 })
  } catch (error) {
    toast.add({ severity: 'error', detail: error.message, life: 4000 })
  } finally {
    busy.value = null
  }
}

function startEdit(item) {
  adding.value = false
  formError.value = ''
  editingId.value = item.id
}

function startAdd() {
  editingId.value = null
  formError.value = ''
  adding.value = true
}

function cancelEdit() {
  editingId.value = null
  adding.value = false
  formError.value = ''
}

async function saveRating(item, value) {
  busy.value = item.id
  const previous = item.rating
  item.rating = value
  try {
    await api.updateReading(props.bookId, item.id, { rating: value })
  } catch (error) {
    item.rating = previous
    toast.add({ severity: 'error', detail: error.message, life: 4000 })
  } finally {
    busy.value = null
  }
}

async function saveEdit(item, fields) {
  busy.value = item.id
  formError.value = ''
  try {
    const result = await api.updateReading(props.bookId, item.id, fields)
    Object.assign(item, result.reading)
    editingId.value = null
    applyBookState(result.book)
  } catch (error) {
    formError.value = error.message
  } finally {
    busy.value = null
  }
}

async function saveNew(fields) {
  busy.value = 'add'
  formError.value = ''
  try {
    const result = await api.addReading(props.bookId, fields)
    readings.value = [...readings.value, result.reading]
    adding.value = false
    applyBookState(result.book)
    // Ordem certa (mais recente primeiro) vem do servidor
    await load()
    applyBookState(result.book)
  } catch (error) {
    formError.value = error.message
  } finally {
    busy.value = null
  }
}

function askDelete(item) {
  confirm.require({
    header: t('history.deleteTitle', { n: ordinal(item) }),
    message: t('history.deleteMessage', { what: describe(item) }),
    icon: 'pi pi-exclamation-triangle',
    acceptClass: 'btn-danger',
    rejectClass: 'btn-text btn-secondary',
    acceptLabel: t('history.deleteConfirm'),
    rejectLabel: t('common.cancel'),
    accept: () => remove(item)
  })
}

async function remove(item) {
  busy.value = item.id
  try {
    const result = await api.deleteReading(props.bookId, item.id)
    readings.value = readings.value.filter(r => r.id !== item.id)
    applyBookState(result.book)
    if (!item.finishedOn) emit('changed', { current_page: null, progress_percent: null })
  } catch (error) {
    toast.add({ severity: 'error', detail: error.message, life: 4000 })
  } finally {
    busy.value = null
  }
}
</script>

<style scoped>
.reading-panel,
.readings-block {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}

.progress-card {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  padding: var(--space-4);
  border-radius: var(--radius-group);
  background: var(--bg-panel);
}

.progress-actions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
}

.progress-actions .btn {
  min-height: 44px;
}

.progress-actions .update-btn {
  flex: 1 1 auto;
}

.history-body {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  padding: 0 var(--space-4) var(--space-3);
}

.readings {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
}

.reading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-2);
  padding: var(--space-2) 0;
  border-top: 1px solid var(--border-color);
}

.reading:first-child {
  border-top: none;
}

.reading-main {
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
  min-width: 0;
}

.nth {
  font-size: var(--fs-xs);
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.4px;
  color: var(--text-muted);
}

.duration {
  text-transform: none;
  letter-spacing: 0;
  font-weight: 500;
}

.dates {
  font-size: var(--fs-sm);
  color: var(--text-primary);
}

.reading-actions {
  display: flex;
  flex-shrink: 0;
  gap: 0.15rem;
}

.muted {
  margin: 0;
  font-size: var(--fs-sm);
  color: var(--text-secondary);
}

.muted.error {
  color: var(--red);
}

.add-btn {
  align-self: flex-start;
  display: inline-flex;
  align-items: center;
  gap: var(--space-1);
  padding: var(--space-1) 0.1rem;
  border: none;
  background: none;
  color: var(--main-color);
  font: inherit;
  font-size: var(--fs-sm);
  font-weight: 600;
  cursor: pointer;
}

.add-btn .pi {
  font-size: var(--fs-xs);
}

.add-btn:hover {
  text-decoration: underline;
  text-underline-offset: 3px;
}

.add-btn:focus-visible {
  outline: var(--focus-ring);
  outline-offset: var(--focus-offset);
  border-radius: var(--radius-sm);
}

@media (pointer: coarse) {
  .add-btn {
    min-height: 44px;
  }
}

</style>
