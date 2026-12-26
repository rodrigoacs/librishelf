<template>
  <div class="post-actions">
    <button
      v-if="canLike"
      type="button"
      class="post-btn"
      :class="{ liked: counts.likedByMe }"
      :aria-pressed="counts.likedByMe"
      :aria-label="counts.likedByMe ? t('posts.unlike') : t('posts.like')"
      :aria-busy="liking ? 'true' : undefined"
      @click="like"
    >
      <i
        :class="counts.likedByMe ? 'pi pi-heart-fill' : 'pi pi-heart'"
        aria-hidden="true"
      ></i>
      <span
        v-if="counts.likeCount"
        aria-hidden="true"
      >{{ counts.likeCount }}</span>
    </button>
    <span
      v-else-if="counts.likeCount"
      class="post-count"
    >
      <i
        class="pi pi-heart"
        aria-hidden="true"
      ></i>
      <span aria-hidden="true">{{ counts.likeCount }}</span>
      <span class="sr-only">{{ t('review.likes', { n: counts.likeCount }, counts.likeCount) }}</span>
    </span>

    <button
      v-if="currentUser && !opened"
      type="button"
      class="post-btn"
      aria-haspopup="dialog"
      :aria-label="commentsLabel"
      @click="openPost(post)"
    >
      <i
        class="pi pi-comment"
        aria-hidden="true"
      ></i>
      <span aria-hidden="true">{{ counts.commentCount || t('posts.comment') }}</span>
    </button>
    <span
      v-else-if="counts.commentCount"
      class="post-count"
    >
      <i
        class="pi pi-comment"
        aria-hidden="true"
      ></i>
      <span aria-hidden="true">{{ counts.commentCount }}</span>
      <span class="sr-only">{{ commentsLabel }}</span>
    </span>
    <span class="spacer"></span>
    <slot />
  </div>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { countsOf, openPost, syncPost, toggleLike } from '../../services/posts.js'
import { currentUser } from '../../services/session.js'
import { useToast } from '../../services/toast.js'

/**
 * Curtir e comentar um post. Sem sessão ou no próprio post, a curtida é só a
 * contagem. O slot é para ações extras à direita (denunciar).
 */
const props = defineProps({
  // { type, id, mine, likeCount, likedByMe, commentCount }
  post: { type: Object, required: true },
  // Já dentro da janela de comentários: o botão de comentar vira contagem
  opened: { type: Boolean, default: false }
})
const { t } = useI18n()
const toast = useToast()

watch(() => props.post, syncPost, { immediate: true })

const counts = computed(() => countsOf(props.post))
const canLike = computed(() => Boolean(currentUser.value) && !props.post.mine)
const commentsLabel = computed(() => t('posts.openComments', { n: counts.value.commentCount }, counts.value.commentCount))

const liking = ref(false)
async function like() {
  // Desligar o botão tiraria o foco do teclado; o segundo toque só espera
  if (liking.value) return
  liking.value = true
  try {
    await toggleLike(props.post)
  } catch (error) {
    toast.add({ severity: 'error', summary: t('review.likeFailed'), detail: error.message, life: 4000 })
  } finally {
    liking.value = false
  }
}
</script>

<style scoped>
.post-actions {
  display: flex;
  align-items: center;
  gap: var(--space-1);
  min-height: 2rem;
}

.spacer {
  flex: 1;
}

.post-btn,
.post-count {
  display: inline-flex;
  align-items: center;
  gap: var(--space-1);
  min-width: 2rem;
  height: 2rem;
  padding: 0 var(--space-2);
  color: var(--text-secondary);
  font: inherit;
  font-size: var(--fs-sm);
  font-variant-numeric: tabular-nums;
}

.post-btn {
  justify-content: center;
  border: none;
  border-radius: var(--radius-pill);
  background: none;
  cursor: pointer;
}

/* O primeiro ícone alinha com o texto de cima */
.post-actions > :first-child {
  margin-left: calc(-1 * var(--space-2));
}

.post-btn:hover {
  background: var(--bg-hover);
  color: var(--text-primary);
}

.post-btn.liked,
.post-btn.liked:hover {
  color: var(--red);
}

.post-btn[aria-busy="true"] {
  cursor: progress;
}

.post-btn:focus-visible {
  outline: var(--focus-ring);
  outline-offset: var(--focus-offset);
}

@media (pointer: coarse) {
  .post-btn {
    min-width: 44px;
    height: 44px;
  }

  /* A área de toque passa da borda do texto e do fim do cartão */
  .post-actions {
    margin-bottom: calc(-1 * var(--space-2));
  }

  .post-actions > .post-btn:first-child {
    justify-content: flex-start;
  }

  .post-count {
    height: 44px;
  }
}
</style>
