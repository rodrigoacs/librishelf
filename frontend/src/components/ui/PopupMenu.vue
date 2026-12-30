<template>
  <div
    :id="id"
    ref="menuEl"
    class="popup-menu"
    role="menu"
    :popover="manual ? 'manual' : 'auto'"
    @toggle="onToggle"
    @keydown="onKeydown"
  >
    <template
      v-for="(item, index) in items"
      :key="index"
    >
      <hr
        v-if="item.separator"
        class="popup-separator"
        role="separator"
      />
      <p
        v-else-if="item.heading"
        class="popup-heading"
        role="presentation"
      >{{ item.heading }}</p>
      <button
        v-else
        type="button"
        :role="item.checked === undefined ? 'menuitem' : 'menuitemradio'"
        :aria-checked="item.checked === undefined ? undefined : String(Boolean(item.checked))"
        class="popup-item"
        :class="{ danger: item.danger, checked: item.checked }"
        tabindex="-1"
        :disabled="item.disabled"
        @click="choose(item)"
      >
        <i
          v-if="item.icon"
          :class="item.icon"
          aria-hidden="true"
        ></i>
        <span>{{ item.label }}</span>
        <i
          v-if="item.checked"
          class="pi pi-check popup-check"
          aria-hidden="true"
        ></i>
      </button>
    </template>
  </div>
</template>

<script setup>
import { onBeforeUnmount, ref } from 'vue'

/**
 * Menu suspenso (no lugar do Menu "popup" do PrimeVue). Usa a Popover API:
 * fica por cima de tudo, fecha clicando fora ou com Esc. Setas do teclado
 * andam entre os itens.
 *
 *   <PopupMenu ref="menu" id="x" :items="[{ label, icon, command, danger? }, { separator: true }]" />
 * Opção de escolha única (ordenar, status): `checked: true|false` vira
 * menuitemradio com o visto; `{ heading: 'Ordenar' }` é um rótulo de grupo.
 *   menu.value.toggle(event), ou menu.value.open(elemento)
 *
 * manual: para abrir com o dedo ainda na tela (toque longo). No modo "auto"
 * o navegador fecharia o menu ao soltar o dedo fora dele; aqui quem fecha é
 * o próximo toque fora ou o Esc.
 * https://html.spec.whatwg.org/multipage/popover.html#popover-light-dismiss
 */
const props = defineProps({
  id: { type: String, required: true },
  items: { type: Array, default: () => [] },
  manual: { type: Boolean, default: false }
})

const menuEl = ref(null)
let anchor = null

function itemsEls() {
  return [...(menuEl.value?.querySelectorAll('.popup-item:not(:disabled)') || [])]
}

function place() {
  const el = menuEl.value
  if (!el || !anchor) return
  const rect = anchor.getBoundingClientRect()
  const menuRect = el.getBoundingClientRect()
  const below = rect.bottom + 6
  // Sem espaço embaixo (barra de ações presa no rodapé): abre para cima
  const top = below + menuRect.height > window.innerHeight - 8 ? rect.top - menuRect.height - 6 : below
  const left = Math.max(8, Math.min(rect.left, window.innerWidth - menuRect.width - 8))
  el.style.top = `${Math.max(8, top)}px`
  el.style.left = `${left}px`
}

function toggle(event) {
  const el = menuEl.value
  if (!el) return
  if (el.matches(':popover-open')) {
    el.hidePopover()
    return
  }
  open(event?.currentTarget || event?.target || null)
}

function open(target) {
  const el = menuEl.value
  if (!el || el.matches(':popover-open')) return
  anchor = target
  el.showPopover()
  if (props.manual) document.addEventListener('pointerdown', closeOutside, true)
  place()
  anchor?.setAttribute('aria-expanded', 'true')
  itemsEls()[0]?.focus()
}

function closeOutside(event) {
  if (!menuEl.value?.contains(event.target)) menuEl.value?.hidePopover()
}
onBeforeUnmount(() => document.removeEventListener('pointerdown', closeOutside, true))

function onToggle(event) {
  if (event.newState === 'closed') {
    document.removeEventListener('pointerdown', closeOutside, true)
    anchor?.setAttribute('aria-expanded', 'false')
    if (menuEl.value?.contains(document.activeElement) || document.activeElement === document.body) anchor?.focus()
  }
}

function choose(item) {
  menuEl.value?.hidePopover()
  item.command?.()
}

function onKeydown(event) {
  const list = itemsEls()
  const index = list.indexOf(document.activeElement)
  if (event.key === 'ArrowDown') list[(index + 1) % list.length]?.focus()
  else if (event.key === 'ArrowUp') list[(index - 1 + list.length) % list.length]?.focus()
  else if (event.key === 'Home') list[0]?.focus()
  else if (event.key === 'End') list[list.length - 1]?.focus()
  else if (event.key === 'Tab' || (props.manual && event.key === 'Escape')) menuEl.value?.hidePopover()
  else return
  if (event.key !== 'Tab') event.preventDefault()
}

defineExpose({ toggle, open })
</script>

<style>
.popup-menu {
  position: fixed;
  inset: auto;
  margin: 0;
  /* Perto da borda da tela o menu encolhia e quebrava os itens: a largura vem
     do conteúdo, e o place() o traz de volta para dentro */
  width: max-content;
  min-width: 12rem;
  max-width: calc(100vw - 16px);
  padding: var(--space-1);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-group);
  background: var(--bg-panel);
  color: var(--text-primary);
  box-shadow: var(--shadow-3);
}

.popup-item {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  width: 100%;
  padding: var(--space-2) var(--space-3);
  border: none;
  border-radius: var(--radius-md);
  background: transparent;
  color: inherit;
  font: inherit;
  font-size: var(--fs-sm);
  text-align: left;
  cursor: pointer;
}

.popup-item .pi {
  color: var(--text-secondary);
  font-size: var(--fs-sm);
}

.popup-item:hover,
.popup-item:focus-visible {
  background: var(--bg-hover);
}

/* O tom do hover sozinho não chega a 3:1 contra o painel: o foco ganha o anel */
.popup-item:focus-visible {
  outline: var(--focus-ring);
  outline-offset: -2px;
}

/* Ação destrutiva (Excluir) */
.popup-item.danger,
.popup-item.danger .pi {
  color: var(--danger);
}

.popup-item:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.popup-item.checked {
  font-weight: 600;
}

.popup-item .popup-check {
  margin-left: auto;
  color: var(--main-color);
}

.popup-heading {
  margin: 0;
  padding: var(--space-2) var(--space-3) var(--space-1);
  color: var(--text-secondary);
  font-size: var(--fs-footnote);
}

.popup-separator {
  margin: var(--space-1) var(--space-2);
  border: none;
  border-top: 1px solid var(--border-color);
}

@media (pointer: coarse) {
  .popup-item {
    min-height: 2.75rem;
  }
}
</style>
