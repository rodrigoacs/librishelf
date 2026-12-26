<template>
  <!-- No body: abre também por cima do livro, que deixa o resto da tela inerte -->
  <Teleport to="body">
    <AppDialog
      v-model:visible="visible"
      :header="t('story.title')"
      @show="paint"
      @hide="openedStory = null"
    >
      <div
        v-if="story"
        class="story-sheet"
      >
        <StoryFrame :ready="drawn">
          <canvas
            ref="canvasEl"
            role="img"
            :aria-label="t('story.alt', { title: text.title })"
          ></canvas>
        </StoryFrame>
        <div class="actions">
          <AppButton
            v-if="canShareFile"
            :label="t('story.share')"
            icon="pi pi-share-alt"
            class="btn-primary"
            :disabled="!ready"
            @click="share(text.title)"
          />
          <AppButton
            :label="IS_APP ? t('story.share') : t('year.download')"
            :icon="IS_APP ? 'pi pi-share-alt' : 'pi pi-download'"
            :class="canShareFile ? 'btn-outlined btn-secondary' : 'btn-primary'"
            :disabled="!ready"
            @click="download"
          />
          <AppButton
            v-if="link"
            :label="t('story.link')"
            icon="pi pi-link"
            class="btn-outlined btn-secondary"
            @click="shareLink({ title: text.title, url: link })"
          />
        </div>
        <p class="sheet-help">{{ link ? t('story.linkHint') : t('story.privateHint') }}</p>
      </div>
    </AppDialog>
  </Teleport>
</template>

<script setup>
import { computed, nextTick, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useI18n } from 'vue-i18n'
import AppButton from '../ui/AppButton.vue'
import AppDialog from '../ui/AppDialog.vue'
import StoryFrame from './StoryFrame.vue'
import { useShareLink } from '../../composables/useShareLink.js'
import { useStoryImage } from '../../composables/useStoryImage.js'
import { IS_APP, SITE_HOST } from '../../config/app.js'
import { currentUser } from '../../services/session.js'
import { openedStory } from '../../services/story.js'
import { bookLink, listLink, reviewLink } from '../../utils/publicLinks.js'
import { drawShareStory, quoteOf } from '../../utils/shareStory.js'

/** Imagem 9:16 e link de um livro terminado, de uma resenha ou de uma lista. Abre por openStory(). */
const { t } = useI18n()
const route = useRoute()
const shareLink = useShareLink()
const { canvasEl, drawn, ready, canShareFile, draw, download, share } = useStoryImage(() => 'librishelf.png')

const visible = ref(false)
const story = ref(null)

const KICKERS = { finished: 'story.finished', review: 'story.review', list: 'story.list' }

const text = computed(() => {
  const { kind, book, review, list } = story.value
  const user = currentUser.value
  return {
    kicker: t(KICKERS[kind]),
    title: kind === 'list' ? list.title : book.title,
    subtitle: kind === 'list' ? '' : book.authors,
    // Spoiler não vai para a imagem; resenha só para seguidores também não
    quote: review && !review.hasSpoiler && review.visibility === 'public' ? quoteOf(review.body) : '',
    by: user ? `@${user.name}` : '',
    footer: user?.isPublic ? `${SITE_HOST}/u/${user.name}` : SITE_HOST
  }
})

// Só há link do que outras pessoas conseguem abrir
const link = computed(() => {
  const user = currentUser.value
  if (!story.value || !user?.isPublic) return ''
  const { kind, book, review, list } = story.value
  if (kind === 'list') return list.isPublic ? listLink(user.name, list) : ''
  return kind === 'review' && review.visibility === 'public' ? reviewLink(user.name, review.id) : bookLink(user.name, book.id)
})

function paint() {
  const { kind, book, items } = story.value
  const covers = kind === 'list' ? items : [{ bookId: book.id, coverVersion: book.coverVersion, title: book.title, authors: book.authors }]
  return draw(canvas => drawShareStory(canvas, {
    covers,
    grid: kind === 'list',
    rating: kind === 'list' ? null : book.rating,
    text: text.value
  }))
}

watch(openedStory, async value => {
  if (!value) return
  story.value = value
  visible.value = true
  // Já estava aberta (outro item): o @show não repete
  await nextTick()
  if (canvasEl.value) paint()
}, { immediate: true })

watch(() => route.fullPath, () => { visible.value = false })
</script>

<style scoped>
.story-sheet {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--space-4);
}

.actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: var(--space-2);
}

.sheet-help {
  margin: 0;
  text-align: center;
}

@media (max-width: 639.98px) {
  .actions {
    flex-direction: column;
    align-self: stretch;
  }
}
</style>
