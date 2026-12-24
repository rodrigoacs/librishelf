<template>
  <!-- Imagem para stories -->
  <YearPanel
    class="story"
    :aria-labelledby="`${uid}-story`"
  >
    <StoryFrame :ready="storyReady">
      <canvas
        ref="canvasEl"
        role="img"
        :aria-label="t('year.storyAlt', { year, n: data.totals.readings })"
      ></canvas>
    </StoryFrame>
    <div class="story-text">
      <h2 :id="`${uid}-story`">{{ t('year.storyTitle') }}</h2>
      <p>{{ t('year.storyText') }}</p>
      <div class="story-actions">
        <AppButton
          v-if="canShareFile"
          :label="t('year.share')"
          icon="pi pi-share-alt"
          class="btn-primary"
          :disabled="!storyReady"
          @click="share(t('year.title', { year }))"
        />
        <AppButton
          :label="IS_APP ? t('year.share') : t('year.download')"
          :icon="IS_APP ? 'pi pi-share-alt' : 'pi pi-download'"
          :class="canShareFile ? 'btn-outlined btn-secondary' : 'btn-primary'"
          :disabled="!storyReady"
          @click="download"
        />
      </div>
      <p class="story-note">{{ t('year.storyPrivacy') }}</p>
    </div>
  </YearPanel>
</template>

<script setup>
import { onMounted } from 'vue'
import { useI18n } from 'vue-i18n'
import AppButton from '../ui/AppButton.vue'
import { currentUser } from '../../services/session.js'
import { useStoryImage } from '../../composables/useStoryImage.js'
import { drawYearStory } from '../../utils/yearStory.js'
import { IS_APP, SITE_HOST } from '../../config/app.js'
import StoryFrame from '../share/StoryFrame.vue'
import YearPanel from './YearPanel.vue'
import { useYearFormat } from './useYearFormat.js'

/**
 * Imagem 9:16 para stories, desenhada no navegador quando a seção aparece
 * (o pai a monta de novo a cada ano carregado). Compartilhar só onde o
 * navegador aceita arquivo; senão, baixar. No app, um botão só: a folha do
 * sistema já traz compartilhar e salvar.
 */
const props = defineProps({
  data: { type: Object, required: true },
  year: { type: Number, required: true },
  // "até 12 de novembro", no ano corrente
  todayLabel: { type: String, required: true }
})

const { t } = useI18n()
const { formatNumber, formatDecimal, monthName } = useYearFormat()

const uid = `year-${Math.random().toString(36).slice(2, 8)}`
const { canvasEl, ready: storyReady, canShareFile, draw, download, share } = useStoryImage(() => `librishelf-${props.year}.png`)

function storyText() {
  const d = props.data
  const highlights = []
  if (d.topRated[0]) highlights.push(t('year.storyFavorite', { title: d.topRated[0].title }))
  if (d.authors[0]?.count > 1) highlights.push(t('year.storyAuthor', { name: d.authors[0].name }))
  if (d.busiestMonth) highlights.push(t('year.storyMonth', { month: monthName(d.busiestMonth.month) }))
  if (highlights.length < 3 && d.longest) highlights.push(t('year.storyLongest', { title: d.longest.title, n: formatNumber(d.longest.pages) }))

  const stats = [{ value: formatNumber(d.totals.readings), label: t('year.booksRead', d.totals.readings) }]
  if (d.totals.pages) stats.push({ value: formatNumber(d.totals.pages), label: t('year.pages', d.totals.pages) })
  if (d.totals.averageRating) stats.push({ value: `${formatDecimal(d.totals.averageRating)}★`, label: t('year.averageRatingShort') })

  const user = currentUser.value
  const site = SITE_HOST
  return {
    title: t('year.storyHeading'),
    subtitle: d.isCurrentYear ? t('year.soFar', { date: props.todayLabel }) : '',
    stats,
    highlights,
    footer: user?.isPublic ? `${site}/u/${user.name}` : site
  }
}

onMounted(() => draw(canvas => drawYearStory(canvas, { year: props.year, covers: props.data.covers, text: storyText() })))
</script>

<style scoped>
.story {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  align-items: center;
  gap: var(--space-7);
}

.story-text h2 {
  margin-bottom: var(--space-2);
}

.story-text p {
  margin: 0 0 var(--space-4);
  color: var(--text-secondary);
  line-height: 1.5;
}

.story-actions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
  margin-bottom: var(--space-4);
}

.story-text .story-note {
  margin: 0;
  font-size: var(--fs-xs);
  color: var(--text-muted);
}

@media (max-width: 639.98px) {
  .story {
    grid-template-columns: minmax(0, 1fr);
    justify-items: center;
    text-align: center;
  }

  .story-actions {
    justify-content: center;
  }
}
</style>
