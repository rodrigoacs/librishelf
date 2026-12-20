<template>
  <picture
    v-if="sources"
    class="landing-shot"
  >
    <source
      v-if="sources.avif"
      :srcset="sources.avif"
      type="image/avif"
    />
    <img
      :src="sources.webp"
      :alt="t(`landing.shots.${name}`)"
      :width="SHOT_SIZE.width"
      :height="SHOT_SIZE.height"
      :loading="eager ? 'eager' : 'lazy'"
      :fetchpriority="eager ? 'high' : undefined"
      decoding="async"
    />
  </picture>
</template>

<script setup>
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { shotSources, SHOT_SIZE } from './shots.js'

/** Print do app numa moldura de celular. `eager`: acima da dobra (o herói). */
const props = defineProps({
  name: { type: String, required: true },
  eager: { type: Boolean, default: false }
})

const { t } = useI18n()
const sources = computed(() => shotSources(props.name))
</script>

<style scoped>
/* Moldura: aro escuro com o vidro da tela dentro (raio menor que o do aro) */
.landing-shot {
  --frame: calc(var(--space-1) * 1.5);
  display: block;
  width: 100%;
  padding: var(--frame);
  box-sizing: border-box;
  border-radius: calc(var(--radius-lg) * 1.75);
  background: var(--bg-input);
  box-shadow:
    0 0 0 1px var(--border-hover),
    var(--shadow-3);
}

.landing-shot img {
  display: block;
  width: 100%;
  height: auto;
  border-radius: calc(var(--radius-lg) * 1.75 - var(--frame));
}
</style>
