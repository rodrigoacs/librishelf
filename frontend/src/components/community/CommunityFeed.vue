<template>
  <ul
    v-if="loading && events.length === 0"
    class="feed-list skeleton-list"
    aria-busy="true"
    :aria-label="t('common.loading')"
  >
    <li
      v-for="n in 4"
      :key="n"
      class="feed-item"
    >
      <AppSkeleton
        width="40px"
        height="40px"
        border-radius="50%"
      />
      <div class="feed-body">
        <AppSkeleton
          width="80%"
          height="1rem"
        />
        <AppSkeleton
          width="45%"
          height="0.8rem"
          class="skeleton-gap"
        />
      </div>
      <AppSkeleton
        width="40px"
        height="60px"
        border-radius="var(--radius-sm)"
      />
    </li>
  </ul>
  <EmptyState
    v-else-if="error"
    variant="error"
    compact
    :level="3"
    :title="t('communityView.load_error')"
    :loading="loading"
    @action="load()"
  />
  <EmptyState
    v-else-if="events.length === 0"
    compact
    :level="3"
    icon="pi pi-globe"
    :title="t('communityView.feed_empty_title')"
    :text="t('communityView.feed_empty')"
  />

  <div
    v-else
    class="feed-days"
  >
    <section
      v-for="day in feedDays"
      :key="day.key"
      class="feed-day"
      :aria-label="dayLabel(day.date, { t, locale })"
    >
      <h2 class="section-title day-title">{{ dayLabel(day.date, { t, locale }) }}</h2>
      <ul class="feed-list">
        <li
          v-for="item in day.items"
          :key="item.key"
          class="feed-item"
          :class="`kind-${item.type}`"
        >
          <CommunityFeedItem
            :item="item"
            :shown-spoilers="shownSpoilers"
            @reveal="revealSpoiler"
          />
        </li>
      </ul>
    </section>
  </div>

  <div
    v-if="hasMore"
    class="load-more"
  >
    <AppButton
      :label="t('publicLibrary.loadMore')"
      icon="pi pi-angle-down"
      class="btn-outlined btn-secondary"
      :loading="loading"
      @click="load({ append: true })"
    />
  </div>
</template>

<script setup>
// Aba "Feed" da Comunidade: eventos de quem a pessoa segue, agrupados por dia,
// com "Carregar mais". Quem decide quando recarregar é a tela (load exposto).
import { ref, computed } from 'vue'
import { useI18n } from 'vue-i18n'
import api from '../../services/api.js'
import { isHistoryReturn } from '../../services/scrollRestore.js'
import AppButton from '../ui/AppButton.vue'
import AppSkeleton from '../ui/AppSkeleton.vue'
import EmptyState from '../ui/EmptyState.vue'
import CommunityFeedItem from './CommunityFeedItem.vue'
import { groupFeed, dayLabel } from '../../utils/feedGroups.js'

const { t, locale } = useI18n()

const events = ref([])
const page = ref(0)
const hasMore = ref(false)
const loading = ref(false)
const error = ref(false)

// Feed agrupado por dia, com eventos repetidos juntos
const feedDays = computed(() => groupFeed(events.value))

// O feed traz também resenhas e listas públicas (kinds=all), em cartões
const FEED_KINDS = 'all'

const shownSpoilers = ref(new Set())
function revealSpoiler(reviewId) {
  shownSpoilers.value = new Set(shownSpoilers.value).add(reviewId)
}

async function load({ append = false } = {}) {
  loading.value = true
  error.value = false
  try {
    const next = append ? page.value + 1 : 1
    const result = await api.getFeed(next, FEED_KINDS)
    events.value = append ? [...events.value, ...result.events] : result.events
    page.value = next
    hasMore.value = result.hasMore
  } catch {
    error.value = true
  } finally {
    loading.value = false
  }
}

/**
 * Atualiza por trás, sem carregando nem erro na tela. Com mais páginas
 * abertas e o voltar do navegador, fica como está: encurtar o feed faria a
 * rolagem pular.
 */
async function refresh() {
  if (loading.value || (page.value > 1 && isHistoryReturn())) return
  if (!events.value.length) return load()
  try {
    const result = await api.getFeed(1, FEED_KINDS)
    if (loading.value) return
    events.value = result.events
    page.value = 1
    hasMore.value = result.hasMore
    error.value = false
  } catch {
    // Fica o que já estava na tela
  }
}

defineExpose({ load, refresh })
</script>

<style scoped>
.skeleton-gap {
  margin-top: var(--space-2);
}

/* Feed em cartões: capa à direita, resenha e lista com cara própria;
   entram em cascata (só os que acabaram de chegar) */
.feed-days {
  display: flex;
  flex-direction: column;
  gap: var(--space-5);
}

.day-title {
  margin: 0 0 var(--space-3);
}

.feed-list {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  list-style: none;
  margin: 0;
  padding: 0;
}

.feed-item {
  display: flex;
  align-items: flex-start;
  gap: var(--space-3);
  padding: var(--space-4);
  border-radius: var(--card-radius);
  background: var(--bg-panel);
}

.feed-item :deep(.feed-body) {
  flex: 1;
  min-width: 0;
}

.load-more {
  display: flex;
  justify-content: center;
}
</style>
