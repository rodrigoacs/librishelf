<template>
  <ul class="landing-checks">
    <li
      v-for="item in items"
      :key="item"
    >{{ item }}</li>
  </ul>
</template>

<script setup>
/** Lista com visto na cor de destaque (herói, privacidade, preços). */
defineProps({
  items: { type: Array, required: true }
})
</script>

<style scoped>
.landing-checks {
  display: grid;
  gap: var(--space-3);
  margin: 0;
  padding: 0;
  list-style: none;
  line-height: 1.4;
}

.landing-checks li {
  display: flex;
  gap: var(--space-3);
}

.landing-checks li::before {
  content: '';
  flex: none;
  width: 0.45rem;
  height: 0.8rem;
  margin: 0.15rem 0.2rem 0 0.15rem;
  border: solid var(--main-color);
  border-width: 0 2px 2px 0;
  transform: rotate(45deg);
}
</style>
