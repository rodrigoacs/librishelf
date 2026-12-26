<template>
  <!-- Escolha de uma cor de destaque em bolinhas (setas trocam, como todo radiogroup) -->
  <div
    ref="group"
    class="color-dots"
    role="radiogroup"
    :aria-label="label || undefined"
    :aria-labelledby="labelledby || undefined"
  >
    <button
      v-for="(color, index) in colors"
      :key="color"
      type="button"
      role="radio"
      class="color-dot"
      :class="{ active: modelValue === color }"
      :style="{ '--dot': `rgb(var(--${color}-solid-rgb))` }"
      :aria-label="colorName(color)"
      :aria-checked="modelValue === color"
      :tabindex="index === current ? 0 : -1"
      @click="emit('update:modelValue', color)"
      @keydown.right.prevent="move(1)"
      @keydown.down.prevent="move(1)"
      @keydown.left.prevent="move(-1)"
      @keydown.up.prevent="move(-1)"
    ></button>
  </div>
</template>

<script setup>
import { computed, ref } from 'vue'
import { useColorName } from '../../composables/useColorName.js'

/** Uso: <ColorDots v-model="color" :colors="ACCENT_COLORS" :label="t('…')" /> */
const props = defineProps({
  modelValue: { type: String, required: true },
  colors: { type: Array, required: true },
  label: { type: String, default: '' },
  labelledby: { type: String, default: '' }
})
const emit = defineEmits(['update:modelValue'])

const colorName = useColorName()
const group = ref(null)
const current = computed(() => Math.max(0, props.colors.indexOf(props.modelValue)))

function move(step) {
  const next = (current.value + step + props.colors.length) % props.colors.length
  emit('update:modelValue', props.colors[next])
  group.value?.children[next]?.focus()
}
</script>

<style scoped>
.color-dots {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-1);
}

/* Bolinha de 28 px num alvo de 44; a escolhida ganha um anel */
.color-dot {
  width: 44px;
  height: 44px;
  border: none;
  border-radius: 50%;
  background: radial-gradient(circle closest-side, var(--dot) 13px, transparent 14px);
  cursor: pointer;
}

.color-dot.active {
  background:
    radial-gradient(circle closest-side, var(--dot) 11px, transparent 11.5px, transparent 13px, var(--text-primary) 13.5px, var(--text-primary) 15px, transparent 15.5px);
}

.color-dot:focus-visible {
  outline: var(--focus-ring);
  outline-offset: -2px;
}
</style>
