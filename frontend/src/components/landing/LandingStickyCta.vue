<template>
  <Transition name="sticky-cta">
    <div
      v-if="visible"
      class="landing-sticky-cta"
    >
      <SignupLink class="btn-lg" />
    </div>
  </Transition>
</template>

<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { stickyCtaVisible } from '../../utils/stickyCta.js'
import SignupLink from './SignupLink.vue'

/**
 * "Criar conta grátis" presa embaixo, só no celular: perto do polegar
 * durante a rolagem. Mostra entre o herói e o fim da página (utils/stickyCta.js).
 */
const props = defineProps({
  hero: { type: Object, default: null },
  end: { type: Object, default: null }
})

const visible = ref(false)
const seen = new Map()
let observer = null

onMounted(() => {
  if (!props.hero || !props.end || typeof IntersectionObserver === 'undefined') return
  observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      seen.set(entry.target, { isIntersecting: entry.isIntersecting, top: entry.boundingClientRect.top })
    }
    visible.value = stickyCtaVisible({ hero: seen.get(props.hero), end: seen.get(props.end) })
  })
  observer.observe(props.hero)
  observer.observe(props.end)
})

onBeforeUnmount(() => observer?.disconnect())
</script>

<style scoped>
.landing-sticky-cta {
  position: fixed;
  inset: auto 0 0;
  z-index: 20;
  display: grid;
  padding: var(--space-3) var(--page-pad-x) calc(var(--space-3) + env(safe-area-inset-bottom, 0px));
  border-top: 1px solid var(--glass-border);
  background: var(--glass-bar-bg);
  backdrop-filter: blur(20px) saturate(180%);
  -webkit-backdrop-filter: blur(20px) saturate(180%);
}

.sticky-cta-enter-active {
  transition: transform var(--dur-medium) var(--ease-enter);
}

.sticky-cta-leave-active {
  transition: transform var(--dur-short) var(--ease-exit);
}

.sticky-cta-enter-from,
.sticky-cta-leave-to {
  transform: translateY(100%);
}

/* Do tablet para cima a barra do topo fica presa: esta não aparece */
@media (min-width: 640px) {
  .landing-sticky-cta {
    display: none;
  }
}
</style>
