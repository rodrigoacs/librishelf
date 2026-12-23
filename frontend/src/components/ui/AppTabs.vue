<template>
  <div
    class="tabs-wrap"
    :class="{ 'fade-start': edges.moreStart.value, 'fade-end': edges.moreEnd.value, segmented }"
  >
    <div
      ref="tabsEl"
      class="app-tabs"
      :class="{ 'segmented-control': segmented }"
      role="tablist"
      :aria-label="label"
    >
      <button
        v-for="tab in tabs"
        :id="`${idPrefix}tab-${tab.key}`"
        :key="tab.key"
        type="button"
        role="tab"
        class="app-tab"
        :class="{ active: modelValue === tab.key }"
        :aria-selected="modelValue === tab.key"
        :aria-controls="`${idPrefix}panel-${tab.key}`"
        :tabindex="modelValue === tab.key ? 0 : -1"
        @click="select(tab.key)"
        @keydown.right.prevent="move(1)"
        @keydown.left.prevent="move(-1)"
      >
        <i
          v-if="tab.icon"
          :class="tab.icon"
          aria-hidden="true"
        ></i>
        {{ tab.label }}
        <span
          v-if="tab.count"
          class="app-tab-count"
        >{{ segmented ? `(${tab.count})` : tab.count }}</span>
      </button>
    </div>
  </div>
</template>

<script setup>
// Abas de página (.app-tabs). Sem espaço, rolam com a ativa no meio. Painéis:
// id `${idPrefix}panel-${key}`; margem por --tabs-margin num ancestral.
// `segmented`: controle segmentado (HIG), trilho em cápsula com a aba ativa
// em branco; mesmas teclas e papéis (tablist). Para 2 a 4 abas curtas.
import { ref, watch, nextTick, onMounted } from 'vue'
import { useScrollEdges } from '../../composables/useScrollEdges.js'
import { scrollBehavior } from '../../utils/motion.js'

const props = defineProps({
  modelValue: { type: String, required: true },
  // [{ key, label, count?, icon? }] (icon: classe do PrimeIcons)
  tabs: { type: Array, required: true },
  label: { type: String, required: true },
  idPrefix: { type: String, default: '' },
  segmented: { type: Boolean, default: false }
})

const emit = defineEmits(['update:modelValue'])

const tabsEl = ref(null)
const edges = useScrollEdges(tabsEl)

function select(key) {
  emit('update:modelValue', key)
}

function move(step) {
  const keys = props.tabs.map(tab => tab.key)
  const next = keys[(keys.indexOf(props.modelValue) + step + keys.length) % keys.length]
  select(next)
  document.getElementById(`${props.idPrefix}tab-${next}`)?.focus()
}

function centerActive(smooth = true) {
  const el = tabsEl.value
  const tab = el?.querySelector('[aria-selected="true"]')
  if (!el || !tab) return
  const left = tab.offsetLeft - (el.clientWidth - tab.offsetWidth) / 2
  el.scrollTo({ left: Math.max(0, left), behavior: scrollBehavior(smooth) })
}

watch(() => props.modelValue, () => nextTick(() => centerActive()))
// Contagens que chegam depois mudam a largura das abas
watch(() => props.tabs, () => nextTick(() => {
  centerActive(false)
  edges.update()
}))

onMounted(() => nextTick(() => {
  centerActive(false)
  edges.update()
}))
</script>

<style scoped>
.tabs-wrap {
  position: relative;
  margin: var(--tabs-margin, 0 0 var(--space-5));
}

.tabs-wrap::before,
.tabs-wrap::after {
  content: '';
  position: absolute;
  top: 0;
  bottom: 1px;
  width: 2.5rem;
  pointer-events: none;
  opacity: 0;
  transition: opacity 0.15s ease;
  z-index: 1;
}

.tabs-wrap::before {
  left: 0;
  background: linear-gradient(to right, var(--bg-app), transparent);
}

.tabs-wrap::after {
  right: 0;
  background: linear-gradient(to left, var(--bg-app), transparent);
}

.tabs-wrap.fade-start::before,
.tabs-wrap.fade-end::after {
  opacity: 1;
}

/* Controle segmentado: trilho de 36 px (44 no toque) no cinza de controle,
   segmentos do mesmo tamanho, o ativo em branco com sombra */
.segmented-control {
  display: grid;
  grid-auto-columns: minmax(0, 1fr);
  grid-auto-flow: column;
  gap: 0;
  padding: 2px;
  border: none;
  border-radius: var(--radius-pill);
  background: var(--fill-control);
  overflow: visible;
}

.segmented-control .app-tab {
  justify-content: center;
  gap: var(--space-1);
  min-height: 32px;
  padding: 0 var(--space-3);
  border: none;
  border-radius: var(--radius-pill);
  color: var(--text-primary);
  font-size: var(--fs-subhead);
  transition: background-color var(--dur-short) var(--ease-standard);
}

/* No largo, o controle não estica pela página inteira */
@media (min-width: 640px) {
  .segmented-control {
    max-width: 32rem;
  }
}

.segmented-control .app-tab {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* Quatro segmentos ou mais (Comunidade): texto menor e menos
   respiro para caber a 360 px */
.segmented-control:has(> :nth-child(4)) .app-tab {
  padding-inline: var(--space-1);
  font-size: var(--fs-sm);
}

.segmented-control .app-tab.active {
  background: var(--bg-panel);
  box-shadow: 0 3px 8px rgba(0, 0, 0, 0.12), 0 1px 1px rgba(0, 0, 0, 0.04);
  font-weight: 600;
}

/* O seletor inteiro dentro do :global(): o que vem depois dele o Vue descarta */
:global([data-theme="dark"] .segmented-control .app-tab.active) {
  background: #636366;
}

.segmented-control .app-tab:focus-visible {
  outline-offset: -3px;
}

.segmented-control .app-tab-count {
  background: none;
  padding: 0;
  color: inherit;
  font-size: inherit;
}

.segmented::before,
.segmented::after {
  display: none;
}

@media (pointer: coarse) {
  .segmented-control .app-tab {
    min-height: 40px;
  }
}

@media (max-width: 639.98px) {
  /* Muitas abas: no celular a fileira rola para o lado (sem esticar a página). */
  .app-tabs {
    contain: inline-size;
  }
}
</style>
