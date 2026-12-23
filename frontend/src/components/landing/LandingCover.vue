<template>
  <!-- Sem a imagem, o título ocupa o lugar da capa -->
  <span
    v-if="failed"
    class="landing-cover missing"
  >{{ book.title }}</span>
  <picture v-else>
    <source
      :srcset="sources.avif"
      type="image/avif"
    />
    <img
      class="landing-cover"
      :src="sources.webp"
      :alt="alt"
      :loading="eager ? 'eager' : 'lazy'"
      decoding="async"
      @error="failed = true"
    />
  </picture>
</template>

<script setup>
import { computed, ref } from 'vue'
import { coverSources } from './covers.js'

/** Capa real da landing. Quem usa define a caixa (largura e altura). */
const props = defineProps({
  book: { type: Object, required: true },
  alt: { type: String, default: '' },
  eager: { type: Boolean, default: false }
})

const failed = ref(false)
const sources = computed(() => coverSources(props.book.cover))
</script>

<style scoped>
picture {
  display: contents;
}

.landing-cover {
  display: block;
  width: 100%;
  height: 100%;
  border-radius: calc(var(--radius-sm) / 2);
  background: var(--bg-input);
  object-fit: cover;
}

.missing {
  display: grid;
  place-items: center;
  box-sizing: border-box;
  padding: var(--space-2);
  overflow: hidden;
  color: var(--text-primary);
  font-family: var(--font-display);
  font-size: var(--fs-footnote);
  font-weight: 600;
  line-height: 1.2;
  text-align: center;
}
</style>
