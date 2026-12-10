<template>
  <nav
    class="nav-links"
    :aria-label="t('menu.library')"
  >
    <template
      v-for="(group, groupIndex) in groups"
      :key="groupIndex"
    >
      <div
        v-if="groupIndex > 0"
        class="separator"
        role="separator"
        :style="{ '--i': group.start - 1 }"
      ></div>
      <router-link
        v-for="(item, index) in group.items"
        :key="item.id"
        v-slot="{ href, navigate }"
        :to="item.path"
        custom
      >
        <a
          :href="href"
          class="nav-item"
          :class="{ active: current === item.id }"
          :aria-current="route.name === item.id ? 'page' : undefined"
          :style="{ '--i': group.start + index }"
          @click="event => onItemClick(event, navigate)"
        >
          <i
            :class="item.icon"
            aria-hidden="true"
          ></i>
          <span>{{ item.label }}</span>
          <span
            v-if="item.badge"
            class="nav-badge"
            :aria-label="t('menu.pending_requests', { n: item.badge }, item.badge)"
          >{{ item.badge }}</span>
        </a>
      </router-link>
    </template>

    <button
      type="button"
      class="nav-item action-item"
      :style="{ '--i': total }"
      @click="handleLogout"
    >
      <i
        class="pi pi-sign-out"
        aria-hidden="true"
      ></i>
      <span>{{ t('menu.logout') }}</span>
    </button>
  </nav>
</template>

<script setup>
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { currentUser } from '../../services/session.js'
import { pendingRequests } from '../../services/social.js'
import { useLogout } from '../../composables/useLogout.js'
import { SIDEBAR, SIDEBAR_ACCOUNT, destinations } from '../../utils/navigation.js'
import { activeDestination } from '../../utils/tabs.js'

/**
 * Itens do menu lateral (fixo no computador, gaveta no tablet) e o "Sair".
 * Clique simples num item: emite `navigate` com a função de navegar do
 * router-link; quem tem a gaveta fecha antes e só então navega.
 */
const emit = defineEmits(['navigate'])

const route = useRoute()
const { t } = useI18n()
const handleLogout = useLogout()

// As abas do celular e, separadas, a Conta e o Admin. Cada item sabe onde
// começa na cascata de entrada (--i), contando o separador.
const groups = computed(() => {
  const main = destinations(SIDEBAR, t, { community: { badge: pendingRequests.value } })
  const account = destinations(currentUser.value?.isAdmin ? [...SIDEBAR_ACCOUNT, 'admin'] : SIDEBAR_ACCOUNT, t)
  return [
    { items: main, start: 0 },
    { items: account, start: main.length + 1 }
  ]
})
const total = computed(() => {
  const last = groups.value.at(-1)
  return last.start + last.items.length
})

// Aceso: a própria rota ou a aba dona dela (Listas acende a Biblioteca)
const current = computed(() => activeDestination(
  groups.value.flatMap(group => group.items.map(item => item.id)),
  route.name
))

// Ctrl/⌘/Shift/botão do meio continuam com o comportamento do navegador
function onItemClick(event, navigate) {
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
  event.preventDefault()
  emit('navigate', navigate)
}
</script>

<style scoped>
.nav-links {
  flex: 1;
  padding: var(--space-4);
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  overflow-y: auto;
}

.nav-item {
  display: flex;
  align-items: center;
  gap: var(--space-4);
  padding: var(--space-3) var(--space-4);
  border-radius: var(--radius-md);
  color: var(--text-secondary);
  text-decoration: none;
  font-weight: 500;
  transition: background-color 0.2s, color 0.2s, transform var(--dur-short);
  font-size: var(--fs-md);
}

button.nav-item {
  background: none;
  border: none;
  width: 100%;
  font: inherit;
  font-weight: 500;
  font-size: var(--fs-md);
  cursor: pointer;
  text-align: left;
}

.nav-item:hover {
  background-color: var(--bg-hover);
  color: var(--text-primary);
}

.nav-item.active {
  background-color: rgba(var(--main-color-rgb), 0.15);
  color: color-mix(in srgb, var(--main-color) var(--tint-text), var(--text-primary));
  font-weight: 600;
}

.nav-item.action-item:hover {
  background-color: color-mix(in srgb, var(--danger) 10%, transparent);
  color: var(--danger);
}

.nav-badge {
  margin-left: auto;
  min-width: 1.25rem;
  height: 1.25rem;
  padding: 0 var(--space-1);
  border-radius: var(--radius-pill);
  background: var(--main-solid);
  color: var(--on-main);
  font-size: var(--fs-xs);
  font-weight: 700;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.separator {
  height: 1px;
  background-color: var(--border-color);
  margin: var(--space-2) 0;
}

@media (max-width: 639.98px) {
  /* A lista rola na vertical; o lado é do gesto de fechar a gaveta (sem
     pan-y aqui o navegador toma o toque e cancela o arrasto) */
  .nav-links {
    overscroll-behavior: contain;
    touch-action: pan-y;
  }

  /* Itens entram em cascata quando a gaveta termina de abrir */
  .sidebar-mobile-open .nav-item,
  .sidebar-mobile-open .separator {
    animation: nav-item-in var(--dur-medium) var(--ease-enter) both;
    animation-delay: calc(min(var(--i, 10), 10) * var(--stagger));
  }
}

@keyframes nav-item-in {
  from {
    opacity: 0;
    /* Entram vindo da direita, como a gaveta (só no celular) */
    transform: translate3d(16px, 0, 0);
  }
}
</style>
