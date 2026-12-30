<template>
  <!-- Topo das páginas públicas de um livro só: capa, título, autores, o slot e
       os botões (slot actions; no celular, embaixo da capa) -->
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
    <div
      v-if="$slots.actions"
      class="book-actions btn-row"
    >
      <slot name="actions" />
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
  display: grid;
  grid-template: auto 1fr / auto minmax(0, 1fr);
  align-items: start;
  column-gap: var(--space-5);
}

.cover {
  grid-row: 1 / -1;
  width: 9rem;
}

.book-actions {
  grid-column: 2;
  margin-top: var(--space-4);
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
    grid-row: 1;
    width: 6.5rem;
  }

  .book-head {
    column-gap: var(--space-4);
  }

  .book-actions {
    grid-column: 1 / -1;
  }

  .book-text h1 {
    font-size: var(--fs-title2);
  }
}
</style>
