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
      <BookHead
        :cover-book-id="review.bookId"
        :cover-version="review.book.coverVersion"
        :title="review.book.title"
        :authors="review.book.authors ?? ''"
      >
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
      </BookHead>
      <ReviewCard
        :review="review"
        full
      />
      <div class="more">
        <router-link
          v-if="review.book.pageKey"
          :to="{ name: 'book-page', params: { key: review.book.pageKey, slug: slugify(review.book.title) || undefined } }"
          class="btn btn-primary"
        >{{ t('publicReview.bookPage') }}</router-link>
        <router-link
          :to="library"
          class="btn btn-outlined btn-secondary"
        >{{ t('lists.seeLibrary', { name: review.author.username }) }}</router-link>
      </div>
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
import BookHead from '../components/public/BookHead.vue'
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
import { slugify } from '../utils/slug.js'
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

.more {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
}
</style>
