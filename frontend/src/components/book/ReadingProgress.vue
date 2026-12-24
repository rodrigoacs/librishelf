<template>
  <div
    class="reading-progress"
    :class="{ compact }"
  >
    <div
      v-if="headline"
      class="headline"
    >
      <h4>{{ headlineText }}</h4>
      <span
        v-if="headlineNote"
        class="label"
      >{{ headlineNote }}</span>
    </div>
    <ProgressBar
      :value="percent ?? 0"
      :label="t('progress.label')"
      :value-text="label"
      :size="headline ? 'lg' : compact ? 'sm' : 'md'"
    />

    <div
      v-if="!editing && !headline"
      class="summary"
    >
      <span class="label">{{ compact && ownButton ? shortLabel : label }}</span>
      <button
        v-if="editable && ownButton"
        type="button"
        class="update-btn"
        :class="{ 'icon-only': compact }"
        :aria-label="t('progress.updateFor', { title })"
        :title="compact ? t('progress.update') : undefined"
        @click="startEditing"
      >
        <i
          class="pi pi-pencil"
          aria-hidden="true"
        ></i>
        <span v-if="!compact">{{ t('progress.update') }}</span>
      </button>
    </div>

    <form
      v-if="editing"
      class="editor"
      novalidate
      @submit.prevent="save"
      @keydown.esc.stop.prevent="editing = false"
    >
      <div class="inputs">
        <template v-if="mode === 'page'">
          <label
            :for="`${uid}-page`"
            class="sr-only"
          >{{ t('progress.page') }}</label>
          <span
            v-if="!compact"
            class="prefix"
            aria-hidden="true"
          >{{ t('progress.pageShort') }}</span>
          <input
            :id="`${uid}-page`"
            ref="firstInput"
            v-model.number="pageInput"
            type="number"
            inputmode="numeric"
            min="0"
            :max="totalInput || 20000"
            class="num"
          />
          <span class="of">{{ compact ? '/' : t('progress.of') }}</span>
          <label
            :for="`${uid}-total`"
            class="sr-only"
          >{{ t('progress.totalPages') }}</label>
          <input
            v-if="!pageCount || editTotal"
            :id="`${uid}-total`"
            v-model.number="totalInput"
            type="number"
            inputmode="numeric"
            min="1"
            max="20000"
            class="num"
            :placeholder="t('progress.totalShort')"
          />
          <button
            v-else
            type="button"
            class="total-btn"
            :title="t('progress.editTotal')"
            @click="editTotal = true"
          >{{ pageCount }}</button>
        </template>
        <template v-else>
          <label
            :for="`${uid}-percent`"
            class="sr-only"
          >{{ t('progress.percent') }}</label>
          <input
            :id="`${uid}-percent`"
            ref="firstInput"
            v-model.number="percentInput"
            type="number"
            inputmode="numeric"
            min="0"
            max="100"
            class="num"
          />
          <span
            class="of"
            aria-hidden="true"
          >%</span>
        </template>
        <button
          type="button"
          class="mode-btn"
          @click="toggleMode"
        >{{ mode === 'page' ? t('progress.usePercent') : t('progress.usePages') }}</button>
      </div>

      <!-- Opcional: o texto vira um post para quem segue a pessoa -->
      <div class="comment-field">
        <label
          :for="`${uid}-comment`"
          class="sr-only"
        >{{ t('progress.comment') }}</label>
        <textarea
          :id="`${uid}-comment`"
          v-model="comment"
          rows="2"
          maxlength="1000"
          class="comment"
          :placeholder="t('progress.commentPlaceholder')"
          :aria-describedby="comment.trim() ? `${uid}-comment-help` : undefined"
        ></textarea>
        <template v-if="comment.trim()">
          <label class="spoiler-check">
            <input
              v-model="hasSpoiler"
              type="checkbox"
            />
            {{ t('review.spoiler') }}
          </label>
          <small
            :id="`${uid}-comment-help`"
            class="label"
          >{{ t(currentUser?.showActivity ? 'progress.commentFollowers' : 'progress.commentPrivate') }}</small>
        </template>
      </div>

      <div class="editor-actions">
        <AppButton
          type="button"
          :label="t('common.cancel')"
          class="btn-text btn-secondary btn-sm"
          @click="editing = false"
        />
        <AppButton
          type="submit"
          :label="t('progress.save')"
          class="btn-primary btn-sm"
          :loading="saving"
        />
      </div>
      <small
        v-if="error"
        class="error"
        role="alert"
      >{{ error }}</small>
    </form>
  </div>
</template>

<script setup>
import ProgressBar from '../ui/ProgressBar.vue'
import { computed, nextTick, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import AppButton from '../ui/AppButton.vue'
import api from '../../services/api.js'
import { currentUser } from '../../services/session.js'
import { useToast } from '../../services/toast.js'
import { pagesLeft, readingPercent } from '../../utils/readingProgress.js'

/**
 * Progresso da leitura em andamento: barra, "Página 150 de 600 · faltam 450" e
 * atualização rápida por página ou por %. Sem o total de páginas, dá para
 * informar junto, e comentar o que está achando. Emite "saved" com
 * { reading, pageCount, updateId }.
 */
const props = defineProps({
  bookId: { type: Number, required: true },
  title: { type: String, default: '' },
  pageCount: { type: Number, default: null },
  currentPage: { type: Number, default: null },
  progressPercent: { type: Number, default: null },
  editable: { type: Boolean, default: true },
  compact: { type: Boolean, default: false },
  // false: sem o lápis; quem usa põe o próprio "Atualizar" e chama
  // startEditing() pelo ref (card do Lendo agora). O rótulo fica por extenso.
  ownButton: { type: Boolean, default: true },
  // Livro aberto: "Página 150 de 600" como título, em cima da barra
  headline: { type: Boolean, default: false }
})
const emit = defineEmits(['saved'])
const { t } = useI18n()
const toast = useToast()

const uid = `progress-${Math.random().toString(36).slice(2, 8)}`
const editing = ref(false)
const saving = ref(false)
const error = ref('')
const mode = ref('page') // page | percent
const editTotal = ref(false)
const pageInput = ref(null)
const totalInput = ref(null)
const percentInput = ref(null)
const firstInput = ref(null)
const comment = ref('')
const hasSpoiler = ref(false)

const pages = computed(() => ({ page: props.currentPage, total: props.pageCount }))
const percent = computed(() => readingPercent({ percent: props.progressPercent, ...pages.value }))
const left = computed(() => pagesLeft(pages.value))

// Card estreito do Início: "42 de 246 · 17%"
const shortLabel = computed(() => {
  if (props.currentPage != null && props.pageCount) {
    return t('progress.pageOfShort', { page: props.currentPage, total: props.pageCount, percent: percent.value ?? 0 })
  }
  return label.value
})

const label = computed(() => {
  if (props.currentPage != null && props.pageCount) {
    return t('progress.pageLeft', { ...pages.value, n: left.value }, left.value)
  }
  if (percent.value != null) return t('progress.percentOnly', { percent: percent.value })
  if (props.currentPage != null) return t('progress.pageOnly', { page: props.currentPage })
  return t('progress.none')
})

const headlineText = computed(() => (left.value === null ? label.value : t('progress.pageTotal', pages.value)))
const headlineNote = computed(() =>
  (left.value === null ? '' : t('progress.left', { percent: percent.value, n: left.value }, left.value)))

async function startEditing() {
  error.value = ''
  editTotal.value = false
  // Com total de páginas, começa pela página; sem ele, pela % (se já havia %)
  mode.value = props.pageCount || props.currentPage != null || props.progressPercent == null ? 'page' : 'percent'
  pageInput.value = props.currentPage
  totalInput.value = props.pageCount
  percentInput.value = percent.value
  comment.value = ''
  hasSpoiler.value = false
  editing.value = true
  await nextTick()
  firstInput.value?.focus()
  firstInput.value?.select?.()
}

async function toggleMode() {
  mode.value = mode.value === 'page' ? 'percent' : 'page'
  error.value = ''
  await nextTick()
  firstInput.value?.focus()
}

defineExpose({ startEditing, editing })

const isInt = value => Number.isInteger(value)

async function save() {
  error.value = ''
  const text = comment.value.trim()
  const body = text ? { comment: text, hasSpoiler: hasSpoiler.value } : {}
  // Só o comentário também vale: página ou % em branco ficam como estavam
  const position = mode.value === 'page' ? pageInput.value : percentInput.value
  const skipPosition = text && (position === null || position === '')
  if (!skipPosition && mode.value === 'page') {
    if (!isInt(pageInput.value) || pageInput.value < 0) {
      error.value = t('progress.errors.page')
      return
    }
    const total = (!props.pageCount || editTotal.value) ? totalInput.value : props.pageCount
    if (total !== null && total !== '' && total !== undefined) {
      if (!isInt(total) || total < 1 || total > 20000) {
        error.value = t('progress.errors.total')
        return
      }
      if (pageInput.value > total) {
        error.value = t('progress.errors.over', { total })
        return
      }
      if (total !== props.pageCount) body.totalPages = total
    }
    body.page = pageInput.value
  } else if (!skipPosition) {
    if (!isInt(percentInput.value) || percentInput.value < 0 || percentInput.value > 100) {
      error.value = t('progress.errors.percent')
      return
    }
    body.percent = percentInput.value
  }

  saving.value = true
  try {
    const result = await api.setProgress(props.bookId, body)
    if (result.updateId) toast.add({ severity: 'success', detail: t('progress.commentSaved'), life: 3000 })
    emit('saved', result)
    editing.value = false
  } catch (err) {
    error.value = err.message || t('progress.errors.save')
  } finally {
    saving.value = false
  }
}
</script>

<style scoped>
.reading-progress {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  min-width: 0;
}

.summary {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  min-height: 2rem;
  gap: var(--space-1) var(--space-3);
  min-width: 0;
}

.headline {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: var(--space-1) var(--space-3);
}

.headline h4 {
  margin: 0;
  font-size: var(--fs-body);
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}

.label {
  font-size: var(--fs-sm);
  color: var(--text-secondary);
  font-variant-numeric: tabular-nums;
}

.update-btn,
.mode-btn,
.total-btn {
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

.update-btn .pi {
  font-size: var(--fs-xs);
}

.update-btn.icon-only {
  justify-content: center;
  width: 2rem;
  height: 2rem;
  border-radius: 50%;
  color: var(--text-secondary);
}

.update-btn.icon-only:hover {
  background: var(--bg-hover);
  color: var(--text-primary);
  text-decoration: none;
}

.update-btn:hover,
.mode-btn:hover {
  text-decoration: underline;
  text-underline-offset: 3px;
}

.update-btn:focus-visible,
.mode-btn:focus-visible,
.total-btn:focus-visible {
  outline: var(--focus-ring);
  outline-offset: var(--focus-offset);
  border-radius: var(--radius-sm);
}

.editor {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
}

.inputs {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  flex-wrap: wrap;
}

.prefix,
.of {
  font-size: var(--fs-sm);
  color: var(--text-secondary);
}

.num {
  width: 4.75rem;
  appearance: textfield;
  -moz-appearance: textfield;
  height: 2.4rem;
  padding: 0 var(--space-2);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-md);
  background: var(--bg-input);
  color: var(--text-primary);
  font: inherit;
  font-variant-numeric: tabular-nums;
}

.num::-webkit-outer-spin-button,
.num::-webkit-inner-spin-button {
  -webkit-appearance: none;
  margin: 0;
}

.num:focus {
  outline: none;
  border-color: var(--main-color);
  box-shadow: var(--focus-glow);
}

.total-btn {
  color: var(--text-primary);
  font-weight: 600;
  text-decoration: underline dotted;
  text-underline-offset: 3px;
}

.comment-field {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
}

.comment {
  width: 100%;
  min-height: 4rem;
  padding: var(--space-2) var(--space-3);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-md);
  background: var(--bg-input);
  color: var(--text-primary);
  font: inherit;
  line-height: 1.4;
  resize: vertical;
}

.comment:focus {
  outline: none;
  border-color: var(--main-color);
  box-shadow: var(--focus-glow);
}

.spoiler-check {
  display: inline-flex;
  align-items: center;
  align-self: flex-start;
  gap: var(--space-2);
  font-size: var(--fs-sm);
  cursor: pointer;
}

.spoiler-check input {
  width: 1.05rem;
  height: 1.05rem;
  margin: 0;
  accent-color: var(--main-solid);
}

.editor-actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  flex-wrap: wrap;
  gap: var(--space-2);
}

.mode-btn {
  font-weight: 500;
  color: var(--text-secondary);
}

.compact .mode-btn {
  flex-basis: 100%;
  justify-content: flex-start;
}

.compact .editor-actions {
  justify-content: flex-start;
}

.error {
  color: var(--red);
  font-size: var(--fs-xs);
}

@media (pointer: coarse) {
  .num {
    height: 44px;
  }

  .update-btn,
  .mode-btn,
  .total-btn,
  .spoiler-check {
    min-height: 44px;
  }

  .update-btn.icon-only {
    width: 44px;
  }
}
</style>
