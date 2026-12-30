<template>
  <article
    class="review-card"
    :class="{ flat }"
  >
    <header class="review-head">
      <div
        v-if="showBook || showAuthor"
        class="who"
      >
        <button
          v-if="showBook"
          type="button"
          class="book-link"
          @click="emit('open-book', review.bookId)"
        >
          <span class="book-title">{{ review.book.title }}</span>
          <span
            v-if="review.book.authors"
            class="book-authors"
          >{{ review.book.authors }}</span>
        </button>
        <span
          v-if="showAuthor"
          class="author"
        >
          <ReaderAvatar
            :username="review.author.username"
            :avatar="review.author.avatarVersion ?? null"
            size="sm"
          />
          <ReaderName
            :username="review.author.username"
            :is-public="review.author.isPublic"
            :query="{ book: review.bookId }"
          />
        </span>
      </div>
      <div class="meta">
        <!-- Sem cabeçalho (dentro do livro aberto) a nota já está logo acima -->
        <StarRating
          v-if="review.book.rating && (showBook || showAuthor)"
          :model-value="review.book.rating"
          size="sm"
          readonly
        />
        <span
          v-if="review.visibility === 'followers'"
          class="badge"
          v-tooltip.top="t('review.followersHint')"
        >
          <i
            class="pi pi-users"
            aria-hidden="true"
          ></i>
          {{ t('review.followersBadge') }}
        </span>
        <time
          class="date"
          :datetime="review.updatedAt"
        >{{ formattedDate }}</time>
      </div>
    </header>

    <div
      class="body-wrap"
      :class="{ concealed: spoilerHidden }"
    >
      <p
        :id="bodyId"
        ref="bodyEl"
        class="body"
        :class="{ clamped: !expanded && !plain && !full }"
        :aria-hidden="spoilerHidden ? 'true' : undefined"
        :inert="spoilerHidden || undefined"
      >{{ review.body }}</p>
      <button
        v-if="spoilerHidden"
        type="button"
        class="spoiler-btn"
        @click="spoilerShown = true"
      >
        <i
          class="pi pi-eye"
          aria-hidden="true"
        ></i>
        {{ t('review.showSpoiler') }}
      </button>
    </div>

    <footer class="review-foot">
      <button
        v-if="overflowing && !spoilerHidden"
        type="button"
        class="text-btn"
        :aria-expanded="expanded"
        :aria-controls="bodyId"
        @click="expanded = !expanded"
      >{{ expanded ? t('review.readLess') : t('review.readMore') }}</button>
      <PostActions
        v-if="!plain"
        :post="post"
        class="actions"
      >
        <button
          v-if="canShare"
          type="button"
          class="icon-btn"
          :aria-label="t('review.share')"
          v-tooltip.top="t('review.share')"
          @click="share"
        >
          <i
            class="pi pi-share-alt"
            aria-hidden="true"
          ></i>
        </button>
        <button
          v-if="canInteract"
          type="button"
          class="icon-btn"
          :aria-label="t('review.report')"
          v-tooltip.top="t('review.report')"
          @click="reportOpen = true"
        >
          <i
            class="pi pi-flag"
            aria-hidden="true"
          ></i>
        </button>
      </PostActions>
    </footer>

    <ReportDialog
      v-if="canInteract"
      v-model:visible="reportOpen"
      :review-id="review.id"
    />
  </article>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import ReaderAvatar from '../ReaderAvatar.vue'
import ReaderName from '../ReaderName.vue'
import StarRating from '../StarRating.vue'
import PostActions from '../community/PostActions.vue'
import ReportDialog from './ReportDialog.vue'
import { useShareLink } from '../../composables/useShareLink.js'
import { currentUser } from '../../services/session.js'
import { reviewLink } from '../../utils/publicLinks.js'

/**
 * Resenha de um leitor: texto (borrado se tiver spoiler, cortado se longo),
 * nota do livro, data, curtir, comentar e denunciar. Curtir/denunciar só para
 * quem está logado e não é o autor.
 */
const props = defineProps({
  review: { type: Object, required: true },
  // No perfil: mostra o livro; na comunidade do livro: mostra quem escreveu
  showBook: { type: Boolean, default: false },
  showAuthor: { type: Boolean, default: false },
  // Sem borda/fundo (dentro de outro painel)
  flat: { type: Boolean, default: false },
  // Página da resenha: texto inteiro
  full: { type: Boolean, default: false },
  // Moderação: texto inteiro, sem borrar e sem curtir/denunciar
  plain: { type: Boolean, default: false }
})
const emit = defineEmits(['open-book'])
const { t, locale } = useI18n()

const bodyId = `review-body-${Math.random().toString(36).slice(2, 8)}`
const bodyEl = ref(null)
const expanded = ref(false)
const overflowing = ref(false)
const spoilerShown = ref(false)
const reportOpen = ref(false)

watch(() => props.review, () => {
  spoilerShown.value = false
  expanded.value = false
  nextTick(measure)
})

const spoilerHidden = computed(() => !props.plain && props.review.hasSpoiler && !spoilerShown.value)
const isOwn = computed(() => currentUser.value?.name === props.review.author?.username)
const canInteract = computed(() => !props.plain && Boolean(currentUser.value) && !isOwn.value)

// O link só abre para os outros se a resenha e a biblioteca forem públicas. No
// livro aberto do dono (flat), quem compartilha é a linha da imagem.
const canShare = computed(() => !props.plain && !(props.flat && isOwn.value) &&
  props.review.visibility === 'public' && Boolean(props.review.author?.isPublic))
const shareLink = useShareLink()
function share() {
  const { id, author, book } = props.review
  return shareLink({ title: t('review.shareText', { title: book.title, name: author.username }), url: reviewLink(author.username, id) })
}

const post = computed(() => {
  const { id, likeCount, likedByMe, commentCount } = props.review
  return { type: 'review', id, mine: isOwn.value, likeCount, likedByMe, commentCount }
})

const formattedDate = computed(() => {
  const date = new Date(props.review.updatedAt)
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleDateString(locale.value, { day: 'numeric', month: 'short', year: 'numeric' })
})

// "Ler mais" só se o texto passar do corte
function measure() {
  const el = bodyEl.value
  if (!el || expanded.value) return
  overflowing.value = el.scrollHeight > el.clientHeight + 2
}

let observer = null
onMounted(() => {
  measure()
  if (typeof ResizeObserver !== 'undefined' && bodyEl.value) {
    observer = new ResizeObserver(() => measure())
    observer.observe(bodyEl.value)
  }
})
onBeforeUnmount(() => observer?.disconnect())
</script>

<style scoped>
.review-card {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  padding: var(--space-4);
  border: 1px solid var(--border-color);
  border-radius: var(--card-radius);
  background: var(--bg-panel);
  min-width: 0;
}

.review-card.flat {
  padding: var(--space-1) 0 0;
  border: none;
  border-radius: 0;
  background: none;
}

/* Quem escreveu (ou o livro) em cima; nota, selo e data embaixo */
.review-head {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
}

.who {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
  min-width: 0;
}

.author {
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
  min-width: 0;
}

.book-link {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.1rem;
  padding: 0;
  border: none;
  background: none;
  color: var(--text-primary);
  font: inherit;
  text-align: left;
  cursor: pointer;
  min-width: 0;
}

.book-title {
  font-family: var(--font-display);
  font-weight: 600;
  font-size: var(--fs-md);
  overflow-wrap: anywhere;
}

.book-link:hover .book-title {
  color: var(--main-color);
}

.book-link:focus-visible {
  outline: var(--focus-ring);
  outline-offset: var(--focus-offset);
  border-radius: var(--radius-sm);
}

.book-authors {
  font-size: var(--fs-xs);
  color: var(--text-secondary);
}

.meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: var(--space-2);
}

.badge {
  display: inline-flex;
  align-items: center;
  gap: var(--space-1);
  padding: 0.1rem var(--space-2);
  border-radius: var(--radius-pill);
  background: rgba(var(--main-color-rgb), 0.12);
  color: var(--main-color);
  font-size: var(--fs-xs);
  font-weight: 600;
}

.badge .pi {
  font-size: var(--fs-2xs);
}

.date {
  font-size: var(--fs-xs);
  color: var(--text-muted);
}

.body-wrap {
  position: relative;
}

.body {
  margin: 0;
  white-space: pre-line;
  overflow-wrap: anywhere;
  line-height: 1.55;
  font-size: var(--fs-md);
  color: var(--text-primary);
}

.body.clamped {
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 6;
  line-clamp: 6;
  overflow: hidden;
}

.concealed .body {
  filter: blur(6px);
  user-select: none;
  min-height: 3.2em;
}

.spoiler-btn {
  position: absolute;
  inset: 0;
  margin: auto;
  width: fit-content;
  height: fit-content;
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
  padding: var(--space-2) var(--space-4);
  border: 1px solid var(--border-hover);
  border-radius: var(--radius-pill);
  background: var(--bg-panel);
  color: var(--text-primary);
  font: inherit;
  font-size: var(--fs-sm);
  font-weight: 600;
  cursor: pointer;
  box-shadow: var(--shadow-2);
}

.spoiler-btn:hover {
  border-color: var(--main-color);
  color: var(--main-color);
}

/* O primeiro ícone recua para alinhar com o texto; ao lado de "Ler mais", não */
.review-foot > .text-btn + .actions {
  margin-left: var(--space-4);
}

.review-foot {
  display: flex;
  align-items: center;
  gap: var(--space-1);
  min-height: 2rem;
}

.actions {
  flex: 1;
}

.text-btn {
  flex: none;
  padding: var(--space-1) 0;
  border: none;
  background: none;
  color: var(--main-color);
  font: inherit;
  font-size: var(--fs-sm);
  font-weight: 600;
  cursor: pointer;
}

.text-btn:hover {
  text-decoration: underline;
  text-underline-offset: 3px;
}

.icon-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: var(--space-1);
  min-width: 2rem;
  height: 2rem;
  padding: 0 var(--space-2);
  border: none;
  border-radius: var(--radius-pill);
  background: none;
  color: var(--text-secondary);
  font: inherit;
  font-size: var(--fs-sm);
  font-variant-numeric: tabular-nums;
  cursor: pointer;
}

.icon-btn:hover {
  background: var(--bg-hover);
  color: var(--text-primary);
}

.icon-btn .pi {
  font-size: var(--fs-sm);
}

.icon-btn:focus-visible,
.text-btn:focus-visible,
.spoiler-btn:focus-visible {
  outline: var(--focus-ring);
  outline-offset: var(--focus-offset);
}

@media (pointer: coarse) {
  .icon-btn {
    min-width: 44px;
    height: 44px;
  }
}
</style>
