<template>
  <div class="page public-review-page">
    <PublicBar />

    <div
      v-if="loading"
      class="skeletons"
      aria-busy="true"
      :aria-label="t('common.loading')"
    >
      <AppSkeleton
        width="60%"
        height="2.5rem"
      />
      <AppSkeleton height="12rem" />
    </div>
    <EmptyState
      v-else-if="notFound"
      icon="pi pi-lock"
      :level="1"
      :title="t('publicReview.notFound')"
      :text="t('publicReview.notFoundText')"
    >
      <template #action>
        <router-link
          :to="library"
          class="btn btn-outlined btn-secondary"
        >{{ t('lists.seeLibrary', { name: username }) }}</router-link>
      </template>
    </EmptyState>
    <EmptyState
      v-else-if="!review"
      variant="error"
      :level="1"
      :title="t('publicReview.loadFailed')"
      @action="load"
    />

    <article
      v-else
      class="review-page"
    >
      <header class="book-head">
        <BookCover
          class="cover"
          aria-hidden="true"
          :book-id="review.bookId"
          :version="review.book.coverVersion"
          :title="review.book.title"
          :author="review.book.authors"
        />
        <div class="book-text">
          <h1>{{ review.book.title }}</h1>
          <p class="authors">{{ review.book.authors }}</p>
          <StarRating
            v-if="review.book.rating"
            :model-value="review.book.rating"
            readonly
          />
          <router-link
            :to="library"
            class="owner"
          >
            <ReaderAvatar
              :username="review.author.username"
              :avatar="review.author.avatarVersion"
              size="sm"
            />
            <span>{{ t('publicReview.by', { name: review.author.username }) }}</span>
          </router-link>
        </div>
      </header>
      <ReviewCard
        :review="review"
        full
      />
      <router-link
        :to="library"
        class="btn btn-outlined btn-secondary see-library"
      >{{ t('lists.seeLibrary', { name: review.author.username }) }}</router-link>
      <VisitorInvite
        v-if="!currentUser"
        :name="review.author.username"
        :username="review.author.username"
        :redirect="route.fullPath"
      />
    </article>
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useI18n } from 'vue-i18n'
import AppSkeleton from '../components/ui/AppSkeleton.vue'
import BookCover from '../components/BookCover.vue'
import EmptyState from '../components/ui/EmptyState.vue'
import PublicBar from '../components/PublicBar.vue'
import ReaderAvatar from '../components/ReaderAvatar.vue'
import ReviewCard from '../components/review/ReviewCard.vue'
import StarRating from '../components/StarRating.vue'
import VisitorInvite from '../components/public/VisitorInvite.vue'
import api from '../services/api.js'
import { setOverlayTitle, setRobots } from '../services/pageTitle.js'
import { currentUser } from '../services/session.js'
import { toApiDate } from '../utils/dates.js'
import { firstVisit } from '../utils/publicVisit.js'

/**
 * Uma resenha pública (/u/<nome>/reviews/<id>), para abrir por link. A prévia
 * no WhatsApp vem do nginx (SSI); aqui é o conteúdo.
 */
const { t } = useI18n()
const route = useRoute()

const review = ref(null)
const loading = ref(true)
const notFound = ref(false)

const username = computed(() => String(route.params.username))
const library = computed(() => ({ name: 'public-library', params: { username: username.value } }))

async function load() {
  loading.value = true
  notFound.value = false
  review.value = null
  try {
    const result = await api.getPublicReview(username.value, route.params.id)
    review.value = result.review
    setRobots(!result.indexable)
    setOverlayTitle(t('review.shareText', { title: review.value.book.title, name: review.value.author.username }))
    countVisit()
  } catch (error) {
    notFound.value = error.status === 404 || error.status === 400
    setRobots(true)
  } finally {
    loading.value = false
  }
}

// Conta como visita à página pública do autor (uma por sessão e dia)
function countVisit() {
  const { username: owner } = review.value.author
  if (currentUser.value?.name === owner) return
  if (firstVisit(() => window.sessionStorage, owner, toApiDate(new Date()))) api.trackPublicPage(owner, 'visit')
}

watch(() => [route.params.username, route.params.id].join('/'), () => {
  if (route.name === 'public-review') load()
}, { immediate: true })
onBeforeUnmount(() => setOverlayTitle(''))
</script>

<style scoped>
.review-page,
.skeletons {
  display: flex;
  flex-direction: column;
  gap: var(--space-5);
  max-width: 45rem;
  margin-inline: auto;
  padding: var(--space-5) 0;
}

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

.owner {
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
  min-height: 44px;
  color: var(--main-color);
  font-weight: 600;
  text-decoration: none;
}

.owner:hover span:last-child {
  text-decoration: underline;
}

.see-library {
  align-self: flex-start;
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
