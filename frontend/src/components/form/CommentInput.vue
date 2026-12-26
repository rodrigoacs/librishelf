<template>
  <div class="comment-input">
    <label
      :for="inputId"
      class="sr-only"
    >{{ label }}</label>
    <div class="comment-row">
      <textarea
        :id="inputId"
        ref="field"
        v-model="text"
        rows="1"
        class="comment-text"
        :placeholder="placeholder || label"
        :aria-invalid="limit.over ? 'true' : undefined"
        :aria-describedby="message || helpShown ? `${inputId}-note` : undefined"
        @keydown.ctrl.enter.prevent="emit('submit')"
        @keydown.meta.enter.prevent="emit('submit')"
      ></textarea>
      <slot name="action"></slot>
    </div>
    <div
      v-if="limit.length"
      class="comment-options"
    >
      <label class="spoiler-check">
        <input
          v-model="spoiler"
          type="checkbox"
        />
        {{ t('review.spoiler') }}
      </label>
      <small
        v-if="limit.near"
        class="counter"
        :class="{ over: limit.over }"
      >{{ t('review.counter', { n: limit.length, max: MAX_COMMENT }) }}</small>
    </div>
    <small
      v-if="message"
      :id="`${inputId}-note`"
      class="comment-error"
      role="alert"
    >{{ message }}</small>
    <small
      v-else-if="helpShown"
      :id="`${inputId}-note`"
      class="comment-help"
    >{{ help }}</small>
  </div>
</template>

<script setup>
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { MAX_COMMENT, commentLimit } from '../../utils/commentLimit.js'

/**
 * Campo de comentário (post ou leitura): o texto, "Contém spoiler" e o
 * limite. Texto grande demais fica inteiro no campo, com o aviso: cortar ao
 * colar perdia o fim sem ninguém notar. Quem usa confere commentLimit() antes
 * de enviar. Ctrl+Enter emite "submit"; o slot action fica ao lado do campo.
 */
const text = defineModel({ type: String, default: '' })
const spoiler = defineModel('spoiler', { type: Boolean, default: false })
const props = defineProps({
  inputId: { type: String, required: true },
  label: { type: String, required: true },
  placeholder: { type: String, default: '' },
  // Quem vai ver, por exemplo: aparece quando há texto
  help: { type: String, default: '' },
  error: { type: String, default: '' }
})
const emit = defineEmits(['submit'])
const { t } = useI18n()

const field = ref(null)
const limit = computed(() => commentLimit(text.value))
const helpShown = computed(() => Boolean(props.help && limit.value.length))
const message = computed(() => (limit.value.over ? t('errors.COMMENT_TOO_LONG', { max: MAX_COMMENT }) : props.error))

defineExpose({ focus: () => field.value?.focus({ preventScroll: true }) })
</script>

<style scoped>
.comment-input {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  min-width: 0;
}

.comment-row {
  display: flex;
  align-items: flex-end;
  gap: var(--space-2);
}

.comment-text {
  flex: 1;
  min-width: 0;
  min-height: var(--comment-min-height, 44px);
  max-height: 8rem;
  padding: 0.6rem var(--space-3);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-md);
  background: var(--bg-input);
  color: var(--text-primary);
  font: inherit;
  line-height: 1.4;
  resize: none;
  /* Cresce com o texto onde o navegador sabe; nos outros, rola */
  field-sizing: content;
}

.comment-text:focus {
  outline: none;
  border-color: var(--main-color);
  box-shadow: var(--focus-glow);
}

.comment-text[aria-invalid="true"] {
  border-color: var(--red);
}

.comment-options {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-3);
}

.spoiler-check {
  display: inline-flex;
  align-items: center;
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

.counter,
.comment-help {
  color: var(--text-secondary);
  font-size: var(--fs-sm);
  font-variant-numeric: tabular-nums;
}

.counter.over,
.comment-error {
  color: var(--red);
}

.comment-error {
  font-size: var(--fs-sm);
}

@media (pointer: coarse) {
  .spoiler-check {
    min-height: 44px;
  }
}
</style>
