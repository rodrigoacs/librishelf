<template>
  <!-- Feed vazio: em vez de só dizer que não há nada, já dá para seguir alguém -->
  <div class="feed-starter">
    <EmptyState
      compact
      :level="3"
      icon="pi pi-users"
      :title="t('communityView.feed_empty_title')"
      :text="t('communityView.feed_empty')"
    />
    <section
      v-if="readers.length"
      class="starter-block"
      aria-labelledby="starter-readers"
    >
      <h2
        id="starter-readers"
        class="section-title"
      >{{ t('communityView.starter_readers') }}</h2>
      <ReaderRows
        :people="readers"
        @followed="onFollowed"
      />
      <AppButton
        v-if="followedAny"
        :label="t('communityView.starter_open')"
        class="btn-primary starter-open"
        @click="emit('open')"
      />
    </section>
    <section
      v-if="reviews.length"
      class="starter-block"
      aria-labelledby="starter-reviews"
    >
      <h2
        id="starter-reviews"
        class="section-title"
      >{{ t('communityView.starter_reviews') }}</h2>
      <ul class="feed-list">
        <li
          v-for="item in reviews"
          :key="item.key"
          class="feed-item"
        >
          <CommunityFeedItem
            :item="item"
            :shown-spoilers="shownSpoilers"
            @reveal="id => emit('reveal', id)"
          />
        </li>
      </ul>
    </section>
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import api from '../../services/api.js'
import { groupFeed } from '../../utils/feedGroups.js'
import AppButton from '../ui/AppButton.vue'
import EmptyState from '../ui/EmptyState.vue'
import CommunityFeedItem from './CommunityFeedItem.vue'
import ReaderRows from './ReaderRows.vue'

/** Para quem ainda não tem feed: leitores para seguir e resenhas recentes da comunidade. */
defineProps({
  shownSpoilers: { type: Set, required: true }
})
const emit = defineEmits(['followed', 'open', 'reveal'])

const READERS_SHOWN = 5

const { t } = useI18n()
const readers = ref([])
const events = ref([])
const reviews = computed(() => groupFeed(events.value).flatMap(day => day.items))

// Seguiu alguém: a lista fica (dá para seguir mais) e aparece o caminho para o feed
const followedAny = ref(false)
function onFollowed() {
  followedAny.value = true
  emit('followed')
}

// Extras: sem eles (ou com erro) fica só o convite
onMounted(async () => {
  const [people, recent] = await Promise.allSettled([api.findReaders(), api.getRecentReviews()])
  if (people.status === 'fulfilled') {
    readers.value = people.value.filter(reader => reader.acceptsFollowers && !reader.followStatus).slice(0, READERS_SHOWN)
  }
  if (recent.status === 'fulfilled') events.value = recent.value.events
})
</script>

<style scoped>
.feed-starter,
.starter-block {
  display: flex;
  flex-direction: column;
  gap: var(--space-5);
}

.starter-block {
  gap: var(--space-3);
}

.section-title {
  margin: 0;
}

.starter-open {
  align-self: flex-start;
}
</style>
