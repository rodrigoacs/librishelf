<template>
  <!-- Moldura 9:16 da imagem; o canvas aparece quando fica pronto -->
  <div
    class="story-frame"
    :class="{ ready }"
  >
    <slot />
    <span
      v-if="!ready"
      class="story-loading"
    >{{ t('year.storyDrawing') }}</span>
  </div>
</template>

<script setup>
import { useI18n } from 'vue-i18n'

defineProps({
  ready: { type: Boolean, required: true }
})
const { t } = useI18n()
</script>

<style scoped>
.story-frame {
  position: relative;
  width: var(--story-width, min(15rem, 27dvh));
  aspect-ratio: 9 / 16;
  border-radius: var(--radius-lg);
  overflow: hidden;
  background: #0e0e11;
  box-shadow: var(--shadow-1);
}

.story-frame :slotted(canvas) {
  display: block;
  width: 100%;
  height: 100%;
  opacity: 0;
  transition: opacity 0.3s ease;
}

.story-frame.ready :slotted(canvas) {
  opacity: 1;
}

.story-loading {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  color: rgba(255, 255, 255, 0.7);
  font-size: var(--fs-sm);
}

@media (prefers-reduced-motion: reduce) {
  .story-frame :slotted(canvas) {
    transition: none;
  }
}
</style>
