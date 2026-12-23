<template>
  <div class="password-field">
    <TextField
      :id="id"
      ref="field"
      :model-value="modelValue"
      :label="label"
      :type="revealed ? 'text' : 'password'"
      :autocomplete="autocomplete"
      :error="error"
      :hint="hint"
      :required="required"
      :input-attrs="{ autocapitalize: 'none', spellcheck: 'false' }"
      @update:model-value="value => emit('update:modelValue', value)"
    >
      <template #suffix>
        <button
          type="button"
          class="reveal-btn"
          :aria-label="revealed ? t('password.hide') : t('password.show')"
          :aria-pressed="revealed ? 'true' : 'false'"
          @click="revealed = !revealed"
        >
          <i
            :class="revealed ? 'pi pi-eye-slash' : 'pi pi-eye'"
            aria-hidden="true"
          ></i>
        </button>
      </template>
    </TextField>

    <ul
      v-if="rules"
      class="rules"
      :aria-label="t('password.rules')"
    >
      <li
        v-for="rule in ruleList"
        :key="rule.key"
        :class="{ met: rule.met }"
      >
        <i
          :class="rule.met ? 'pi pi-check' : 'pi pi-circle'"
          aria-hidden="true"
        ></i>
        {{ t(`password.${rule.key}`) }}
        <span class="sr-only">({{ rule.met ? t('password.met') : t('password.missing') }})</span>
      </li>
    </ul>
  </div>
</template>

<script setup>
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import TextField from './TextField.vue'
import { passwordRules } from '../../utils/password.js'

/**
 * Senha com botão de mostrar/esconder. `rules` mostra embaixo o que falta
 * enquanto a pessoa digita (a mesma regra do servidor) e `start-revealed`
 * começa com a senha à vista, no lugar do campo de confirmar.
 */
const props = defineProps({
  modelValue: { type: String, default: '' },
  id: { type: String, required: true },
  label: { type: String, required: true },
  autocomplete: { type: String, default: 'current-password' },
  error: { type: String, default: '' },
  hint: { type: String, default: '' },
  required: { type: Boolean, default: false },
  rules: { type: Boolean, default: false },
  startRevealed: { type: Boolean, default: false }
})

const emit = defineEmits(['update:modelValue'])
const { t } = useI18n()
const revealed = ref(props.startRevealed)
const field = ref(null)

const ruleList = computed(() => passwordRules(props.modelValue || ''))

defineExpose({ focus: () => field.value?.focus() })
</script>

<style scoped>
.password-field {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
}

.reveal-btn {
  flex-shrink: 0;
  width: 2.5rem;
  height: 2.5rem;
  margin-right: var(--space-1);
  border: none;
  border-radius: 50%;
  background: transparent;
  color: var(--text-secondary);
  cursor: pointer;
}

.reveal-btn:hover {
  color: var(--text-primary);
  background: var(--bg-hover);
}

.reveal-btn:focus-visible {
  outline: var(--focus-ring);
}

.rules {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-1) var(--space-4);
  margin: var(--space-1) 0 0;
  padding: 0;
  color: var(--text-secondary);
  font-size: var(--fs-sm);
  list-style: none;
}

.rules li {
  display: flex;
  align-items: center;
  gap: var(--space-2);
}

.rules .pi {
  font-size: var(--fs-xs);
}

.rules .met {
  color: var(--green);
}
</style>
