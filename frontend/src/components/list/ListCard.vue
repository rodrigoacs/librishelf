<template>
  <router-link
    :to="to"
    class="list-card"
    data-press
  >
    <span
      class="stack"
      aria-hidden="true"
    >
      <BookCover
        v-for="cover in list.covers.slice(0, COVERS_SHOWN)"
        :key="cover.bookId"
        class="stack-cover"
        :book-id="cover.bookId"
        :version="cover.coverVersion"
        :title="cover.title"
        :author="cover.authors || ''"
      />
      <span
        v-if="list.covers.length === 0"
        class="stack-empty"
      >
        <i class="pi pi-list"></i>
      </span>
    </span>

    <span class="info">
      <span class="title">{{ list.title }}</span>
      <span class="meta">
        <span>{{ t('lists.count', { n: list.itemCount }, list.itemCount) }}</span>
        <span
          v-if="showVisibility"
          class="visibility"
        >
          <span aria-hidden="true">·</span>
          <i
            :class="list.isPublic ? 'pi pi-globe' : 'pi pi-lock'"
            aria-hidden="true"
          ></i>
          {{ list.isPublic ? t('lists.public') : t('lists.private') }}
        </span>
      </span>
    </span>
    <i
      class="pi pi-chevron-right chevron"
      aria-hidden="true"
    ></i>
  </router-link>
</template>

<script setup>
import { useI18n } from 'vue-i18n'
import BookCover from '../BookCover.vue'

/** Uma lista: três capas sobrepostas, nome, quantos livros e (do dono) se é pública. */
defineProps({
  list: { type: Object, required: true },
  to: { type: [String, Object], required: true },
  showVisibility: { type: Boolean, default: false }
})
const COVERS_SHOWN = 3
const { t } = useI18n()
</script>

<style scoped>
.list-card {
  --cover: 60px;
  --overlap: 30px;
  display: flex;
  flex: 1;
  align-items: center;
  gap: var(--space-4);
  min-width: 0;
  padding: var(--space-4);
  border-radius: var(--card-radius);
  background: var(--bg-panel);
  color: var(--text-primary);
  text-decoration: none;
}

.list-card:hover {
  background: var(--bg-hover);
}

.list-card:focus-visible {
  outline: var(--focus-ring);
  outline-offset: var(--focus-offset);
}

/* A largura é sempre a de três capas: os nomes ficam alinhados */
.stack {
  display: flex;
  flex: none;
  width: calc(3 * var(--cover) - 2 * var(--overlap));
}

.stack-cover {
  flex: none;
  width: var(--cover);
  border-radius: var(--radius-sm);
  box-shadow: 0 0 0 3px var(--bg-panel);
}

.stack-cover + .stack-cover {
  margin-left: calc(-1 * var(--overlap));
}

.list-card:hover .stack-cover {
  box-shadow: 0 0 0 3px var(--bg-hover);
}

.stack-empty {
  display: flex;
  align-items: center;
  justify-content: center;
  width: var(--cover);
  aspect-ratio: 2 / 3;
  border-radius: var(--radius-sm);
  background: var(--fill-control);
  color: var(--text-secondary);
}

.info {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: var(--space-1);
  min-width: 0;
}

.title {
  font-family: var(--font-display);
  font-size: var(--fs-lg);
  font-weight: 600;
  line-height: 1.25;
  overflow-wrap: anywhere;
}

.meta {
  display: flex;
  flex-wrap: wrap;
  gap: 0 var(--space-1);
  color: var(--text-secondary);
  font-size: var(--fs-subhead);
}

.visibility {
  display: inline-flex;
  align-items: center;
  gap: var(--space-1);
}

.visibility .pi {
  font-size: var(--fs-xs);
}

.chevron {
  flex: none;
  color: var(--text-muted);
  font-size: var(--fs-footnote);
}

/* Celular: linhas de um cartão só (ListGrid) */
@media (max-width: 639.98px) {
  .list-card {
    --cover: 45px;
    --overlap: 22px;
    gap: var(--space-3);
    padding: var(--space-3) var(--space-4);
    border-radius: 0;
  }

  .stack-cover {
    box-shadow: 0 0 0 2px var(--bg-panel);
  }

  .title {
    font-size: var(--fs-body);
  }
}
</style>
