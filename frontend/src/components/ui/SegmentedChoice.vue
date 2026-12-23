<template>
  <!-- Mesma cara das abas segmentadas (AppTabs segmented), para escolher um
       valor num formulário: grupo com botões de alternar, não abas -->
  <div
    class="segmented-control"
    role="group"
    :aria-labelledby="labelledby || undefined"
    :aria-label="label || undefined"
  >
    <button
      v-for="option in options"
      :key="option.value"
      type="button"
      class="app-tab"
      :class="{ active: modelValue === option.value }"
      :aria-pressed="modelValue === option.value"
      @click="emit('update:modelValue', option.value)"
    >{{ option.label }}</button>
  </div>
</template>

<script setup>
defineProps({
  modelValue: { type: String, default: '' },
  // [{ value, label }]
  options: { type: Array, required: true },
  label: { type: String, default: '' },
  labelledby: { type: String, default: '' }
})
const emit = defineEmits(['update:modelValue'])
</script>
