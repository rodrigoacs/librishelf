<template>
  <!-- Cápsula com texto e seta que abre um PopupMenu ("Recentes ⌄", "2026 ⌄",
       status do livro). O nome acessível é o texto visível; `ariaLabel`
       completa quando o texto sozinho não diz o que o menu faz. -->
  <button
    type="button"
    class="menu-button"
    :class="`is-${variant}`"
    aria-haspopup="menu"
    aria-expanded="false"
    :aria-controls="menuId"
    :aria-label="ariaLabel || (variant === 'icon' ? label : undefined)"
    data-press
    @click="menu?.toggle($event)"
  >
    <i
      v-if="icon"
      :class="icon"
      class="menu-button-icon"
      aria-hidden="true"
    ></i>
    <span
      v-if="variant !== 'icon'"
      class="menu-button-label"
    >{{ label }}</span>
    <i
      v-if="variant !== 'icon'"
      class="pi pi-chevron-down menu-button-chevron"
      aria-hidden="true"
    ></i>
  </button>
  <PopupMenu
    :id="menuId"
    ref="menu"
    :items="items"
  />
</template>

<script setup>
import { ref } from 'vue'
import PopupMenu from './PopupMenu.vue'

/**
 * Uso:
 *   <MenuButton menu-id="sort-menu" :label="t('library.sort.recent')" :items="sortItems" />
 * Variantes: fill (cinza de controle, padrão), accent (cheio na cor de
 * destaque: status do livro), glass (vidro, no topo da tela: ano do Painel),
 * link (só o texto, na cor de destaque) e icon (só o ícone; o texto vira nome).
 * Itens no formato do PopupMenu (checked marca a opção atual).
 */
defineProps({
  label: { type: String, required: true },
  items: { type: Array, required: true },
  menuId: { type: String, required: true },
  icon: { type: String, default: '' },
  ariaLabel: { type: String, default: '' },
  variant: { type: String, default: 'fill', validator: v => ['fill', 'accent', 'glass', 'link', 'icon'].includes(v) }
})

const menu = ref(null)
</script>

<style>
.menu-button {
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: var(--space-2);
  min-height: 36px;
  max-width: 100%;
  padding: 0 var(--space-4);
  border: none;
  border-radius: var(--radius-pill);
  background: var(--fill-control);
  color: var(--text-primary);
  font: inherit;
  font-size: var(--fs-subhead);
  font-weight: 500;
  cursor: pointer;
}

.menu-button-label {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.menu-button-chevron {
  font-size: 0.65rem;
}

.menu-button.is-accent {
  background: var(--main-solid);
  color: var(--on-main);
  font-weight: 600;
}

.menu-button.is-glass {
  min-height: 44px;
  border: 0.5px solid var(--glass-border);
  background: var(--glass-bg);
  -webkit-backdrop-filter: blur(20px) saturate(180%);
  backdrop-filter: blur(20px) saturate(180%);
  box-shadow: var(--glass-shadow);
  font-size: var(--fs-body);
}

.menu-button.is-link,
.menu-button.is-icon {
  padding: 0;
  background: none;
}

/* Igual ao .link-btn, para ficar ao lado de links */
.menu-button.is-link {
  color: var(--main-color);
  font-size: var(--fs-sm);
  font-weight: 600;
}

.menu-button.is-icon {
  justify-content: center;
  width: 44px;
  margin-right: -12px;
  font-size: var(--fs-body);
}

.menu-button:hover {
  filter: brightness(0.96);
}

.menu-button:focus-visible {
  outline: var(--focus-ring);
  outline-offset: var(--focus-offset);
}

@media (pointer: coarse) {
  .menu-button {
    min-height: 44px;
  }
}
</style>
