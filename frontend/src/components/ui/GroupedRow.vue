<template>
  <!-- Linha de lista agrupada: abre outra tela (`to`), faz uma ação (clique)
       ou só mostra um valor. Ícone em quadrado colorido (`tone`), valor e
       contagem à direita, chevron em quem navega. `action` = linha-ação
       (texto na cor de destaque, sem chevron); `danger` = em vermelho. -->
  <component
    :is="tag"
    ref="root"
    v-bind="linkAttrs"
    class="grouped-row"
    :class="{ interactive: clickable, 'has-icon': icon, action, danger, disabled }"
    :disabled="tag === 'button' && disabled ? true : undefined"
    :aria-describedby="help && clickable ? helpId : undefined"
    :data-press="clickable ? '' : undefined"
    @click="onClick"
  >
    <span
      v-if="icon"
      class="row-icon-box"
      :class="tone ? `tone-${tone}` : 'tone-plain'"
      aria-hidden="true"
    ><i :class="icon"></i></span>
    <span class="row-body">
      <span class="row-text">
        <label
          v-if="labelFor"
          :for="labelFor"
          class="row-label"
        >{{ label }}</label>
        <span
          v-else
          class="row-label"
        ><slot name="label">{{ label }}</slot></span>
        <span
          v-if="help"
          :id="helpId"
          class="row-help"
        >{{ help }}</span>
      </span>
      <span
        v-if="value"
        class="row-value"
      >{{ value }}</span>
      <span
        v-if="badge"
        class="row-badge"
        aria-hidden="true"
      >{{ badge > 99 ? '99+' : badge }}</span>
      <slot name="trailing">
        <i
          v-if="loading"
          class="pi pi-spin pi-spinner row-trail"
          aria-hidden="true"
        ></i>
        <i
          v-else-if="showChevron"
          class="row-trail"
          :class="trailIcon"
          aria-hidden="true"
        ></i>
      </slot>
    </span>
  </component>
</template>

<script setup>
import { computed, ref, useId } from 'vue'
import { RouterLink } from 'vue-router'

/**
 * Uso:
 *   <GroupedRow :label="t('home.requestsRow')" icon="pi pi-user-plus" tone="blue" :badge="n" :to="{ name: 'community' }" />
 *   <GroupedRow :label="t('book.reread')" action @click="…" />
 *   <GroupedRow :label="…" label-for="switch-id"><template #trailing><AppSwitch id="switch-id" … /></template></GroupedRow>
 * `interactive` faz um <button> (ação ou folha); `to` faz um link. A contagem
 * (`badge`) é só visual: diga o número no rótulo ou num texto sr-only.
 * Tons: blue, green, orange, red, purple, yellow, indigo, teal, gray.
 */
const props = defineProps({
  label: { type: String, required: true },
  help: { type: String, default: '' },
  value: { type: String, default: '' },
  icon: { type: String, default: '' },
  tone: { type: String, default: '' },
  badge: { type: Number, default: 0 },
  to: { type: [String, Object], default: null },
  interactive: { type: Boolean, default: false },
  action: { type: Boolean, default: false },
  trailIcon: { type: String, default: 'pi pi-chevron-right' },
  // Sem chevron mesmo sendo clicável (ex.: linha que abre o editor ali mesmo)
  noChevron: { type: Boolean, default: false },
  labelFor: { type: String, default: '' },
  // id fixo da ajuda (quando um interruptor no trailing aponta para ela)
  helpId: { type: String, default: '' },
  danger: { type: Boolean, default: false },
  disabled: { type: Boolean, default: false },
  loading: { type: Boolean, default: false }
})
const emit = defineEmits(['click'])

// Para o foco voltar à linha por código (utils/focusNext.js)
const root = ref(null)
defineExpose({ focus: options => (root.value?.$el ?? root.value)?.focus?.(options) })

const autoHelpId = `row-help-${useId()}`
const helpId = computed(() => props.helpId || autoHelpId)
const clickable = computed(() => Boolean(props.to) || props.interactive || props.action)
const tag = computed(() => (props.to ? RouterLink : clickable.value ? 'button' : 'div'))
const linkAttrs = computed(() => (props.to ? { to: props.to } : tag.value === 'button' ? { type: 'button' } : {}))
const showChevron = computed(() => clickable.value && !props.action && !props.danger && !props.noChevron && props.trailIcon)

function onClick(event) {
  if (props.disabled) {
    event.preventDefault()
    return
  }
  if (clickable.value) emit('click', event)
}
</script>

<style>
/* Sem scoped: SettingsRow e as telas ajustam a linha sem :deep */
.grouped-row {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  width: 100%;
  min-height: 46px;
  padding: 0 0 0 var(--space-4);
  border: none;
  background: none;
  color: var(--text-primary);
  font: inherit;
  font-size: var(--fs-body);
  text-align: left;
  text-decoration: none;
}

.grouped-row.has-icon {
  min-height: 52px;
}

/* Separador recuado: começa no texto, não na borda nem no ícone */
.grouped-row + .grouped-row .row-body {
  border-top: 0.5px solid var(--separator);
}

.row-body {
  display: flex;
  flex: 1;
  align-items: center;
  gap: var(--space-2);
  min-width: 0;
  align-self: stretch;
  padding: var(--space-3) var(--space-4) var(--space-3) 0;
}

.grouped-row.interactive {
  cursor: pointer;
}

/* --bg-input, não --bg-hover: neste o texto de ajuda e o vermelho ficam abaixo
   de 4,5:1 no tema claro (groupedRow.test.js) */
.grouped-row.interactive:hover:not(.disabled) {
  background: var(--bg-input);
}

.grouped-row.interactive:focus-visible {
  outline: var(--focus-ring);
  outline-offset: -2px;
  border-radius: var(--radius-group);
}

.grouped-row.disabled {
  cursor: default;
  opacity: 0.6;
}

.row-icon-box {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  border-radius: 8px;
  background: var(--row-tone, var(--main-solid));
  color: #ffffff;
  font-size: 0.95rem;
}

.row-icon-box .pi {
  font-size: inherit;
}

/* Ícone sem quadro colorido (linhas que não pedem cor) */
.row-icon-box.tone-plain {
  background: none;
  color: var(--text-secondary);
}

.tone-blue { --row-tone: rgb(var(--blue-solid-rgb)); }
.tone-green { --row-tone: rgb(var(--green-solid-rgb)); }
.tone-orange { --row-tone: rgb(var(--orange-solid-rgb)); }
.tone-red { --row-tone: rgb(var(--red-solid-rgb)); }
.tone-purple { --row-tone: rgb(var(--purple-solid-rgb)); }
.tone-yellow { --row-tone: rgb(var(--yellow-solid-rgb)); }
.tone-indigo { --row-tone: rgb(var(--indigo-solid-rgb)); }
.tone-teal { --row-tone: rgb(var(--teal-solid-rgb)); }
.tone-gray { --row-tone: #6e6e73; }
.tone-dark { --row-tone: #3a3a3c; }

.row-text {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.row-label {
  overflow-wrap: anywhere;
}

label.row-label {
  cursor: pointer;
}

.row-help {
  color: var(--text-secondary);
  font-size: var(--fs-footnote);
  line-height: 1.4;
}

.row-value {
  flex: 0 1 auto;
  max-width: 55%;
  overflow: hidden;
  color: var(--text-secondary);
  text-overflow: ellipsis;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}

.row-badge {
  flex: none;
  min-width: 24px;
  height: 24px;
  padding: 0 7px;
  border-radius: var(--radius-pill);
  background: var(--badge);
  color: #ffffff;
  font-size: var(--fs-footnote);
  font-weight: 600;
  line-height: 24px;
  text-align: center;
  box-sizing: border-box;
}

.row-trail {
  flex: none;
  color: var(--text-muted);
  font-size: var(--fs-footnote);
}

.grouped-row.action .row-label {
  color: var(--main-color);
}

.grouped-row.danger .row-label {
  color: var(--danger);
}

.grouped-row.action.has-icon .row-icon-box.tone-plain,
.grouped-row.danger .row-icon-box.tone-plain {
  color: inherit;
}
</style>
