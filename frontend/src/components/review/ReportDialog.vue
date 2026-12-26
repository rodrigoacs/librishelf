<template>
  <!-- No body: a resenha pode estar dentro de outro diálogo (o do livro) -->
  <Teleport to="body">
    <AppDialog
      :visible="visible"
      size="sm"
      :header="t(`${prefix}.reportTitle`)"
      @update:visible="value => emit('update:visible', value)"
    >
      <form
        class="report-form"
        novalidate
        @submit.prevent="submit"
      >
        <p class="intro">{{ t(`${prefix}.reportIntro`, { name: username }) }}</p>

        <fieldset
          ref="reasonsEl"
          class="reasons"
          :aria-describedby="missing ? `${noteId}-missing` : undefined"
        >
          <legend class="sr-only">{{ t('review.reportReason') }}</legend>
          <label
            v-for="option in reasons"
            :key="option"
            class="reason"
            :class="{ selected: reason === option }"
          >
            <input
              v-model="reason"
              type="radio"
              name="report-reason"
              :value="option"
              @change="missing = false"
            />
            <span>{{ t(`${reasonPrefix}.reasons.${option}`) }}</span>
          </label>
          <small
            v-if="missing"
            :id="`${noteId}-missing`"
            class="error"
            role="alert"
          >{{ t('review.reportPick') }}</small>
        </fieldset>

        <div class="note-field">
          <label
            :for="noteId"
            class="note-label"
          >{{ t('review.reportNote') }}</label>
          <textarea
            :id="noteId"
            v-model="note"
            rows="3"
            :maxlength="MAX_NOTE"
            class="note"
          ></textarea>
          <small class="counter">{{ note.length }}/{{ MAX_NOTE }}</small>
        </div>

        <small
          v-if="error"
          class="error"
          role="alert"
        >{{ error }}</small>

        <div class="actions">
          <AppButton
            type="button"
            :label="t('common.cancel')"
            class="btn-text btn-secondary"
            @click="emit('update:visible', false)"
          />
          <AppButton
            type="submit"
            :label="t('review.reportSend')"
            icon="pi pi-flag"
            class="btn-primary"
            :loading="sending"
          />
        </div>
      </form>
    </AppDialog>
  </Teleport>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import AppDialog from '../ui/AppDialog.vue'
import AppButton from '../ui/AppButton.vue'
import api from '../../services/api.js'
import { useToast } from '../../services/toast.js'

/**
 * Denunciar uma resenha (reviewId), uma foto de perfil (kind="avatar") ou a
 * apresentação do perfil (kind="bio"), as duas com username: motivo +
 * observação opcional (vai para a moderação).
 */
const props = defineProps({
  visible: { type: Boolean, default: false },
  kind: { type: String, default: 'review' }, // review | avatar | bio | comment | update
  reviewId: { type: Number, default: null },
  // Comentário ou atualização da leitura (kind="comment" | "update")
  targetId: { type: Number, default: null },
  username: { type: String, default: '' }
})
const emit = defineEmits(['update:visible'])
const { t } = useI18n()
const toast = useToast()

const REASONS = { review: ['spoiler', 'offensive', 'spam', 'other'], avatar: ['offensive', 'impersonation', 'spam', 'other'] }
// A bio usa os mesmos motivos (e textos) da foto
const isProfile = computed(() => props.kind === 'avatar' || props.kind === 'bio')
const prefix = computed(() => ({ avatar: 'avatar', bio: 'bio', comment: 'comment', update: 'comment' })[props.kind] ?? 'review')
const reasonPrefix = computed(() => isProfile.value ? 'avatar' : 'review')
const reasons = computed(() => REASONS[isProfile.value ? 'avatar' : 'review'])
const MAX_NOTE = 500
const noteId = `report-note-${Math.random().toString(36).slice(2, 8)}`

// Sem motivo marcado de saída: marcado, ele ia junto sem a pessoa ler
const reason = ref('')
const missing = ref(false)
const reasonsEl = ref(null)
const note = ref('')
const error = ref('')
const sending = ref(false)

watch(() => props.visible, open => {
  if (!open) return
  reason.value = ''
  missing.value = false
  note.value = ''
  error.value = ''
})

async function submit() {
  error.value = ''
  if (!reason.value) {
    missing.value = true
    reasonsEl.value?.querySelector('input')?.focus()
    return
  }
  sending.value = true
  try {
    if (props.kind === 'avatar') await api.reportAvatar(props.username, reason.value, note.value.trim() || undefined)
    else if (props.kind === 'bio') await api.reportBio(props.username, reason.value, note.value.trim() || undefined)
    else if (props.targetId) await api.reportPost(props.kind, props.targetId, reason.value, note.value.trim() || undefined)
    else await api.reportReview(props.reviewId, reason.value, note.value.trim() || undefined)
    emit('update:visible', false)
    toast.add({ severity: 'success', summary: t('review.reportSent'), detail: t('review.reportSentDetail'), life: 4000 })
  } catch (err) {
    error.value = err.message || t('review.reportFailed')
  } finally {
    sending.value = false
  }
}
</script>

<style scoped>
.report-form {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
}

.intro {
  margin: 0;
  color: var(--text-secondary);
  font-size: var(--fs-sm);
  line-height: 1.5;
}

.reasons {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  margin: 0;
  padding: 0;
  border: none;
}

.reason {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  min-height: 2.75rem;
  padding: 0 var(--space-3);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-md);
  cursor: pointer;
  font-size: var(--fs-md);
}

.reason:hover {
  border-color: var(--border-hover);
}

.reason.selected {
  border-color: var(--main-color);
  background: rgba(var(--main-color-rgb), 0.08);
}

.reason input {
  accent-color: var(--main-solid);
  width: 1.05rem;
  height: 1.05rem;
  margin: 0;
}

.reason:has(input:focus-visible) {
  outline: var(--focus-ring);
  outline-offset: var(--focus-offset);
}

.note-field {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
}

.note-label {
  font-size: var(--fs-sm);
  color: var(--text-secondary);
}

.note {
  width: 100%;
  resize: vertical;
  padding: var(--space-2) var(--space-3);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-md);
  background: var(--bg-input);
  color: var(--text-primary);
  font: inherit;
  line-height: 1.45;
}

.note:focus {
  outline: none;
  border-color: var(--main-color);
  box-shadow: var(--focus-glow);
}

.counter {
  align-self: flex-end;
  color: var(--text-muted);
  font-size: var(--fs-xs);
  font-variant-numeric: tabular-nums;
}

.error {
  color: var(--red);
  font-size: var(--fs-sm);
}

.actions {
  display: flex;
  justify-content: flex-end;
  flex-wrap: wrap;
  gap: var(--space-2);
}
</style>
