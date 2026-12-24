<template>
  <div class="page book-page">
    <PublicBar />

    <div
      v-if="loading"
      class="content"
      aria-busy="true"
      :aria-label="t('common.loading')"
    >
      <AppSkeleton height="13rem" />
      <AppSkeleton height="9rem" />
    </div>
    <EmptyState
      v-else-if="notFound"
      icon="pi pi-book"
      :level="1"
      :title="t('bookPage.notFound')"
      :text="t('bookPage.notFoundText')"
    >
      <template #action>
        <router-link
          to="/"
          class="btn btn-outlined btn-secondary"
        >{{ t('notFound.goHome') }}</router-link>
      </template>
    </EmptyState>
    <EmptyState
      v-else-if="!book"
      variant="error"
      :level="1"
      :title="t('bookPage.loadFailed')"
      @action="load"
    />

    <article
      v-else
      class="content"
    >
      <BookHead
        :cover-book-id="book.cover.bookId"
        :cover-version="book.cover.version"
        :title="book.title"
        :authors="book.authors ?? ''"
      >
        <p
          v-if="book.averageRating"
          class="average"
        >
          <StarRating
            :model-value="Math.round(book.averageRating)"
            readonly
            aria-hidden="true"
          />
          <span>{{ t('bookPage.average', { n: average, count: book.ratingCount }) }}</span>
        </p>
        <p class="readers">
          {{ t('bookPage.readers', { n: book.readerCount }, book.readerCount) }}
          <template v-if="book.finishedCount"> · {{ t('bookPage.finished', { n: book.finishedCount }, book.finishedCount) }}</template>
        </p>
        <div class="actions">
          <router-link
            v-if="!currentUser"
            :to="{ name: 'register', query: { redirect: route.path, ref: 'pagina-livro' } }"
            class="btn btn-primary"
          >{{ t('bookPage.want') }}</router-link>
          <router-link
            v-else-if="book.viewer?.bookId"
            :to="{ name: 'library', query: { book: book.viewer.bookId } }"
            class="btn btn-primary"
          >{{ t('bookPage.inShelf') }}</router-link>
          <AppButton
            v-else-if="book.viewer?.sourceId"
            :label="t('bookPage.want')"
            icon="pi pi-bookmark"
            class="btn-primary"
            :loading="adding"
            @click="want"
          />
          <AppButton
            :label="t('lists.share')"
            icon="pi pi-share-alt"
            class="btn-outlined btn-secondary"
            @click="shareLink({ title: book.title, url: bookPageLink(book) })"
          />
        </div>
      </BookHead>

      <section
        class="reviews"
        aria-labelledby="book-page-reviews"
      >
        <h2
          id="book-page-reviews"
          class="section-title"
        >{{ t('bookPage.reviews') }}</h2>
        <ReviewCard
          v-for="review in book.reviews"
          :key="review.id"
          :review="review"
          show-author
        />
        <p
          v-if="!book.reviewCount"
          class="muted"
        >{{ t('bookPage.noReviews') }}</p>
        <!-- Resenhas de quem não quer aparecer em buscadores: só com conta -->
        <p
          v-else-if="!currentUser && membersOnly > 0"
          class="members"
        >
          {{ t('bookPage.membersOnly', { n: membersOnly }, membersOnly) }}
          <router-link :to="{ name: 'login', query: { redirect: route.path } }">{{ t('publicPage.invite.login') }}</router-link>
        </p>
      </section>
    </article>
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import AppButton from '../components/ui/AppButton.vue'
import AppSkeleton from '../components/ui/AppSkeleton.vue'
import BookHead from '../components/public/BookHead.vue'
import EmptyState from '../components/ui/EmptyState.vue'
import PublicBar from '../components/PublicBar.vue'
import ReviewCard from '../components/review/ReviewCard.vue'
import StarRating from '../components/StarRating.vue'
import { useShareLink } from '../composables/useShareLink.js'
import api from '../services/api.js'
import { setOverlayTitle, setRobots } from '../services/pageTitle.js'
import { currentUser } from '../services/session.js'
import { useToast } from '../services/toast.js'
import { bookPageLink } from '../utils/publicLinks.js'
import { slugify } from '../utils/slug.js'

/**
 * Página pública de um livro (/book/<obra ou ISBN>/<título>): nota média,
 * resenhas da comunidade e "Quero ler". A prévia e o canonical vêm do nginx.
 */
const { t, locale } = useI18n()
const route = useRoute()
const router = useRouter()
const toast = useToast()
const shareLink = useShareLink()

const book = ref(null)
const loading = ref(true)
const notFound = ref(false)
const adding = ref(false)

const average = computed(() => book.value.averageRating.toLocaleString(locale.value, { minimumFractionDigits: 1, maximumFractionDigits: 1 }))
const membersOnly = computed(() => book.value.reviewCount - book.value.reviews.length)

async function load() {
  loading.value = true
  notFound.value = false
  book.value = null
  try {
    book.value = await api.getBookPage(String(route.params.key))
    const { key, title, indexable } = book.value
    setRobots(!indexable)
    setOverlayTitle(title)
    // Endereço preferido: a obra no lugar do ISBN, com o título no fim
    const slug = slugify(title)
    if (route.params.key !== key || (slug && route.params.slug !== slug)) {
      router.replace({ name: 'book-page', params: { key, slug: slug || undefined } })
    }
  } catch (error) {
    notFound.value = error.status === 404
    setRobots(true)
  } finally {
    loading.value = false
  }
}

async function want() {
  adding.value = true
  try {
    const { bookId } = await api.wantFromCommunity(book.value.viewer.sourceId)
    book.value.viewer.bookId = bookId
    toast.add({ severity: 'success', detail: t('bookPage.added'), life: 3000 })
  } catch (error) {
    toast.add({ severity: 'error', detail: error.message, life: 4000 })
  } finally {
    adding.value = false
  }
}

watch(() => route.params.key, key => {
  if (route.name === 'book-page' && key !== book.value?.key) load()
}, { immediate: true })
onBeforeUnmount(() => setOverlayTitle(''))
</script>

<style scoped>
.content {
  display: flex;
  flex-direction: column;
  gap: var(--space-6);
  max-width: 45rem;
  margin-inline: auto;
  padding: var(--space-5) 0;
}

.average,
.readers {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-1) var(--space-2);
  margin: 0;
}

.readers,
.members {
  color: var(--text-secondary);
}

.actions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
  margin-top: var(--space-2);
}

.reviews {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}

.reviews h2,
.members {
  margin: 0;
}
</style>
