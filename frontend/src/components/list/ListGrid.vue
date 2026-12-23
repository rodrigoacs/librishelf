<template>
  <!-- Listas em cartões no largo; no celular, linhas de um cartão só -->
  <ul class="list-grid">
    <li
      v-for="list in lists"
      :key="list.id"
    >
      <ListCard
        :list="list"
        :to="linkOf(list)"
        :show-visibility="showVisibility"
      />
    </li>
  </ul>
</template>

<script setup>
import ListCard from './ListCard.vue'

defineProps({
  lists: { type: Array, required: true },
  // list => destino do cartão
  linkOf: { type: Function, required: true },
  showVisibility: { type: Boolean, default: false }
})
</script>

<style scoped>
.list-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 20rem), 1fr));
  gap: var(--space-4);
  margin: 0;
  padding: 0;
  list-style: none;
}

.list-grid > li {
  display: flex;
  min-width: 0;
}

@media (max-width: 639.98px) {
  .list-grid {
    gap: 0;
    overflow: hidden;
    border-radius: var(--card-radius);
  }

  .list-grid > li + li {
    border-top: 0.5px solid var(--separator);
  }
}
</style>
