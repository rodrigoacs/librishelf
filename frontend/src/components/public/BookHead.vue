<template>
  <!-- Topo das páginas públicas de um livro só: capa, título, autores e o slot -->
  <header class="book-head">
    <BookCover
      class="cover"
      aria-hidden="true"
      :book-id="coverBookId"
      :version="coverVersion"
      :title="title"
      :author="authors"
    />
    <div class="book-text">
      <h1>{{ title }}</h1>
      <p
        v-if="authors"
        class="authors"
      >{{ authors }}</p>
      <slot />
    </div>
  </header>
</template>

<script setup>
import BookCover from '../BookCover.vue'

defineProps({
  coverBookId: { type: Number, required: true },
  coverVersion: { type: [Number, null], default: null },
  title: { type: String, required: true },
  authors: { type: String, default: '' }
})
</script>

<style scoped>
.book-head {
  display: flex;
  align-items: flex-start;
  gap: var(--space-5);
}

.cover {
  flex: 0 0 auto;
  width: 9rem;
}

.book-text {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--space-2);
  min-width: 0;
}

.book-text h1 {
  margin: 0;
  font-family: var(--font-display);
  line-height: 1.15;
  overflow-wrap: anywhere;
}

.authors {
  margin: 0;
  color: var(--text-secondary);
}

@media (max-width: 639.98px) {
  .cover {
    width: 6.5rem;
  }

  .book-head {
    gap: var(--space-4);
  }

  .book-text h1 {
    font-size: var(--fs-title2);
  }
}
</style>
