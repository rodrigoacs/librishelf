<template>
  <!-- Ícones da barra de abas: contorno parado, preenchido na aba ativa (o
       PrimeIcons não tem as versões cheias). 24 × 24, cor do texto. -->
  <svg
    class="tab-svg"
    width="24"
    height="24"
    viewBox="0 0 24 24"
    aria-hidden="true"
    focusable="false"
    fill="none"
    stroke="currentColor"
    stroke-width="1.8"
    stroke-linecap="round"
    stroke-linejoin="round"
  >
    <path
      v-if="name === 'home'"
      d="M3.5 10.2 12 3.5l8.5 6.7V19a1.5 1.5 0 0 1-1.5 1.5h-4.25v-5.75h-5.5v5.75H5A1.5 1.5 0 0 1 3.5 19z"
      :fill="filled ? 'currentColor' : 'none'"
    />
    <g
      v-else-if="name === 'library'"
      :fill="filled ? 'currentColor' : 'none'"
    >
      <rect
        x="3.5"
        y="4"
        width="4"
        height="16.5"
        rx="1"
      />
      <rect
        x="9.5"
        y="4"
        width="4"
        height="16.5"
        rx="1"
      />
      <path d="m15.2 5.3 3.7-1.1 3 15.6-3.8 1z" />
    </g>
    <g
      v-else-if="name === 'community'"
      :fill="filled ? 'currentColor' : 'none'"
    >
      <circle
        cx="9"
        cy="8"
        r="3.75"
      />
      <path d="M2.75 20c0-3.6 2.8-6.25 6.25-6.25S15.25 16.4 15.25 20z" />
      <path
        d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18 13.9c2 .7 3.3 2.9 3.3 5.6"
        fill="none"
      />
    </g>
    <g
      v-else-if="name === 'dashboard'"
      :stroke-width="filled ? 2.6 : 1.8"
    >
      <path d="M5 20.5V12.5M9.67 20.5V6M14.33 20.5V9.5M19 20.5V3.5" />
    </g>
  </svg>
</template>

<script setup>
defineProps({
  name: { type: String, required: true },
  filled: { type: Boolean, default: false }
})
</script>

<style scoped>
.tab-svg {
  display: block;
  width: 24px;
  height: 24px;
}
</style>
