<template>
  <BookFormShell
    :heading-id="`${idPrefix}-find-heading`"
    :title="t('home.addBook')"
    :subtitle="t('bookForm.newSubtitle')"
    @submit.prevent="submit"
  >
    <div class="quick-body">
      <BookSearch
        ref="search"
        v-model:picked="picked"
        :id-prefix="idPrefix"
        :scan="scan"
        @open="id => emit('open', id)"
        @isbn="value => { isbn = value }"
      />

      <p
        v-if="error"
        class="quick-error"
        role="alert"
      >{{ error }}</p>

      <div
        v-if="picked"
        class="where"
      >
        <h3 :id="`${idPrefix}-where`">{{ t('bookSearch.where') }}</h3>
        <SegmentedChoice
          class="where-choice"
          :model-value="status"
          :options="statusOptions"
          :labelledby="`${idPrefix}-where`"
          @update:model-value="pickStatus"
        />
        <p
          v-if="status === 'none'"
          class="where-caption"
        >{{ t('bookForm.statusNone') }}</p>
        <DateField
          v-if="statusDate && status !== 'want'"
          :id="`${idPrefix}-quick-date`"
          v-model="statusDate"
          :label="status === 'read' ? t('bookForm.readOn') : t('bookForm.startedOn')"
          :min-date="READ_MIN_DATE"
          :max-date="today"
        />
      </div>

      <button
        type="button"
        class="link-btn tall manual"
        @click="emit('manual', draft())"
      >{{ t('bookSearch.manual') }}</button>
    </div>

    <template #footer>
      <AppButton
        :label="t('common.cancel')"
        class="btn-text btn-secondary"
        :disabled="saving"
        @click="emit('cancel')"
      />
      <AppButton
        type="submit"
        :label="picked ? t('bookSearch.add', { title: picked.title }) : t('bookForm.submitCreate')"
        icon="pi pi-plus"
        class="btn-primary"
        :loading="saving"
        :disabled="!picked"
      />
    </template>
  </BookFormShell>
</template>

<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import AppButton from '../ui/AppButton.vue'
import SegmentedChoice from '../ui/SegmentedChoice.vue'
import DateField from '../form/DateField.vue'
import BookFormShell from './BookFormShell.vue'
import BookSearch from './BookSearch.vue'
import { useCreateBook } from '../../composables/useCreateBook.js'
import { useIsPhone } from '../../composables/useIsPhone.js'
import { blankBookForm, fillEmptyFields, validateBookForm } from '../../utils/bookForm.js'
import { READ_MIN_DATE, startOfToday } from '../../utils/dates.js'
import { STATUS_OPTIONS, toggleStatus } from '../../utils/readingStatus.js'

/**
 * Adicionar livro em dois passos: achar e confirmar. Emite 'saved' com o
 * resultado; 'manual' com o rascunho para o formulário completo
 * ({ form, status, statusDate, openLibrary }); 'open' com o id de um livro que
 * já está na estante; 'cancel'.
 */
defineProps({
  idPrefix: { type: String, required: true },
  scan: { type: Boolean, default: false }
})
const emit = defineEmits(['saved', 'manual', 'open', 'cancel'])
const { t } = useI18n()
const createBook = useCreateBook()
const phone = useIsPhone()

const search = ref(null)
const picked = ref(null)
const isbn = ref(null)
const status = ref('want')
const statusDate = ref(null)
const saving = ref(false)
const error = ref('')
const today = startOfToday()

watch(picked, () => { error.value = '' })

// No celular o teclado cobriria o botão da câmera
onMounted(() => { if (!phone.value) search.value?.focus() })

const statusOptions = computed(() => STATUS_OPTIONS.map(value => ({
  value,
  label: value === 'read' ? t('bookSearch.alreadyRead') : t(`status.${value}`)
})))

function pickStatus(option) {
  const next = toggleStatus({ status: status.value, date: statusDate.value }, option)
  status.value = next.status
  statusDate.value = next.date
}

function draft() {
  const form = blankBookForm()
  if (picked.value) fillEmptyFields(form, picked.value)
  else if (isbn.value) form.isbn = isbn.value
  const { olWorkKey, olEditionKey, coverId } = picked.value ?? {}
  return {
    form,
    status: picked.value ? status.value : 'none',
    statusDate: statusDate.value,
    openLibrary: picked.value ? { olWorkKey, olEditionKey, coverId } : null
  }
}

async function submit() {
  if (saving.value || !picked.value) return
  const book = draft()
  // Resultado sem autor, por exemplo: completa no formulário
  if (Object.keys(validateBookForm(book.form, book)).length) {
    emit('manual', book)
    return
  }
  saving.value = true
  error.value = ''
  try {
    emit('saved', await createBook(book))
  } catch (err) {
    error.value = err.message || t('book.toast_error')
  } finally {
    saving.value = false
  }
}
</script>

<style scoped>
.quick-body {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: var(--space-5);
  min-height: 0;
  padding: var(--space-6) var(--space-7);
  overflow-y: auto;
  overscroll-behavior: contain;
}

.where {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}

.where h3 {
  margin: 0;
  font-size: var(--fs-body);
  font-weight: 600;
}

.where-choice {
  max-width: none;
}

.where-caption,
.quick-error {
  margin: 0;
  color: var(--text-secondary);
  font-size: var(--fs-sm);
}

.quick-error {
  color: var(--red);
}

.manual {
  align-self: flex-start;
}

@media (max-width: 1023.98px) {
  .quick-body {
    padding: var(--space-5);
  }
}

@media (max-width: 639.98px) {
  .quick-body {
    padding: var(--space-1) var(--space-4) var(--space-4);
  }
}
</style>
