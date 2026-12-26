<template>
  <!-- Imagem para stories -->
  <YearPanel
    class="story"
    :aria-labelledby="`${uid}-story`"
  >
    <div class="story-intro">
      <h2
        :id="`${uid}-story`"
        ref="titleEl"
        tabindex="-1"
      >{{ t('year.storyTitle') }}</h2>
      <p>{{ t('year.storyText') }}</p>
    </div>

    <!-- A prévia acompanha a rolagem: cada escolha aparece na hora -->
    <div class="story-preview">
      <StoryFrame :ready="drawn">
        <canvas
          ref="canvasEl"
          role="img"
          :aria-label="t('year.storyAlt', { year, n: data.totals.readings })"
        ></canvas>
      </StoryFrame>
    </div>

    <div class="story-options">
      <div class="option">
        <h3 :id="`${uid}-model`">{{ t('year.storyModel') }}</h3>
        <SegmentedChoice
          v-model="options.model"
          :options="choices('storyModels', STORY_MODELS)"
          :labelledby="`${uid}-model`"
        />
      </div>
      <div class="option">
        <h3 :id="`${uid}-background`">{{ t('year.storyBackground') }}</h3>
        <SegmentedChoice
          v-model="options.background"
          :options="choices('storyBackgrounds', STORY_BACKGROUNDS)"
          :labelledby="`${uid}-background`"
        />
      </div>
      <div class="option">
        <h3 :id="`${uid}-color`">{{ t('year.storyColor') }}</h3>
        <ColorDots
          v-model="color"
          class="story-colors"
          :colors="colors"
          :labelledby="`${uid}-color`"
        />
      </div>

      <GroupedList class="story-more">
        <GroupedRow
          v-if="maxBooks"
          :label="t('year.storyBooksShort')"
          :value="pickedIds.length ? t('year.storyPicked', booksShown.length) : t('year.storyAutomatic')"
          interactive
          @click="picking = true"
        />
        <GroupedFold
          v-model:open="contentOpen"
          :label="t('year.storyContent')"
          :value="t('year.storyContentCount', { n: contentChoices.filter(item => item.on).length, total: contentChoices.length })"
          flush
        >
          <GroupedRow
            v-for="item in contentChoices"
            :key="item.key"
            :label="t(`year.storyShow.${item.key}`)"
            :label-for="`${uid}-${item.key}`"
          >
            <template #trailing>
              <AppSwitch
                :input-id="`${uid}-${item.key}`"
                :model-value="item.on"
                @update:model-value="on => { options.content = setStoryContent(options.content, item, on) }"
              />
            </template>
          </GroupedRow>
        </GroupedFold>
      </GroupedList>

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
        <AppButton
          v-if="isStoryCustomized(options, year)"
          :label="t('year.storyReset')"
          class="btn-text btn-secondary"
          @click="reset"
        />
      </div>
      <p class="story-note">{{ t('year.storyPrivacy') }}</p>
    </div>

    <YearStoryBooks
      v-model:visible="picking"
      :books="books"
      :failed="booksFailed"
      :current="booksShown.map(book => book.bookId)"
      :automatic="automatic.map(book => book.bookId)"
      :max="maxBooks"
      @load="loadBooks"
      @change="ids => { options.books = { ...options.books, [year]: ids } }"
    />
  </YearPanel>
</template>

<script setup>
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import AppButton from '../ui/AppButton.vue'
import AppSwitch from '../ui/AppSwitch.vue'
import ColorDots from '../ui/ColorDots.vue'
import GroupedFold from '../ui/GroupedFold.vue'
import GroupedList from '../ui/GroupedList.vue'
import GroupedRow from '../ui/GroupedRow.vue'
import SegmentedChoice from '../ui/SegmentedChoice.vue'
import StoryFrame from '../share/StoryFrame.vue'
import YearPanel from './YearPanel.vue'
import YearStoryBooks from './YearStoryBooks.vue'
import api from '../../services/api.js'
import { currentUser } from '../../services/session.js'
import { useStoryImage } from '../../composables/useStoryImage.js'
import { ACCENT_COLORS, PRO_ACCENTS, useTheme } from '../../composables/useTheme.js'
import { focusNext } from '../../utils/focusNext.js'
import { drawYearStory } from '../../utils/yearStory.js'
import { yearStoryContent } from '../../utils/yearStoryContent.js'
import {
  isStoryCustomized, readStoryOptions, resetStoryOptions, saveStoryOptions, setStoryContent, STORY_BACKGROUNDS,
  STORY_BOOKS, STORY_MODELS, storyBooks, storyContentChoices
} from '../../utils/yearStoryOptions.js'
import { seasonYear } from '../../utils/yearSeason.js'
import { IS_APP, SITE_HOST } from '../../config/app.js'
import { useYearFormat } from './useYearFormat.js'

/**
 * Imagem 9:16 para stories, desenhada no navegador quando a seção aparece
 * (o pai a monta de novo a cada ano carregado) e a cada escolha. As escolhas
 * ficam no aparelho (utils/yearStoryOptions.js). Compartilhar só onde o
 * navegador aceita arquivo; senão, baixar. No app, um botão só: a folha do
 * sistema já traz compartilhar e salvar.
 */
const props = defineProps({
  data: { type: Object, required: true },
  year: { type: Number, required: true },
  // "26 de dezembro", no ano corrente
  todayLabel: { type: String, required: true }
})

const { t, locale } = useI18n()
const { formatNumber, formatDecimal, monthName, monthShort } = useYearFormat()
const { accentColor, themeVersion } = useTheme()

const uid = `year-${Math.random().toString(36).slice(2, 8)}`
const { canvasEl, drawn, ready: storyReady, canShareFile, draw, download, share } = useStoryImage(() => `librishelf-${props.year}.png`)

const options = reactive(readStoryOptions([...ACCENT_COLORS, ...PRO_ACCENTS]))
const contentOpen = ref(false)
const picking = ref(false)
const titleEl = ref(null)
const covers = new Map()

const choices = (group, values) => values.map(value => ({ value, label: t(`year.${group}.${value}`) }))

// A cor do app vem marcada e é seguida se mudar; as do Pro só aparecem para quem usa uma
const colors = computed(() => (PRO_ACCENTS.includes(accentColor.value) ? [accentColor.value, ...ACCENT_COLORS] : ACCENT_COLORS))
const color = computed({
  get: () => (colors.value.includes(options.accent) ? options.accent : accentColor.value),
  set: value => { options.accent = value === accentColor.value ? null : value }
})

// Livros do ano: só são pedidos para escolher, ou quando já há uma escolha guardada
const books = ref(null)
const booksFailed = ref(false)
async function loadBooks() {
  booksFailed.value = false
  try {
    books.value = (await api.getBooksOfYear(props.year)).books
  } catch {
    booksFailed.value = true
  }
}

const maxBooks = computed(() => STORY_BOOKS[options.model])
const pickedIds = computed(() => options.books[props.year] ?? [])
const automatic = computed(() => props.data.covers.slice(0, maxBooks.value))
const booksShown = computed(() => storyBooks({
  ids: pickedIds.value, books: books.value ?? props.data.covers, automatic: automatic.value, max: maxBooks.value
}))

const user = computed(() => currentUser.value)
const contentChoices = computed(() => storyContentChoices({
  model: options.model,
  content: options.content,
  data: props.data,
  hasProfile: Boolean(user.value?.isPublic),
  inSeason: seasonYear() === props.year
}))

const content = computed(() => {
  const shown = Object.fromEntries(contentChoices.value.map(item => [item.key, item.on]))
  return yearStoryContent({
    data: props.data,
    model: options.model,
    shown,
    books: booksShown.value,
    address: shown.profile ? `${SITE_HOST}/u/${user.value.name}` : SITE_HOST,
    todayLabel: t('year.soFar', { date: props.todayLabel }),
    t,
    format: { number: formatNumber, decimal: formatDecimal, monthName, monthShort }
  })
})

function paint() {
  return draw(canvas => drawYearStory(canvas, {
    content: content.value,
    background: options.background,
    accent: color.value,
    cache: covers
  }))
}

function reset() {
  Object.assign(options, resetStoryOptions(options, props.year))
  // O botão some junto com o que ele desfez
  focusNext(titleEl)
}

watch(options, value => saveStoryOptions(value))
// O texto do conteúdo basta para saber se a imagem mudou (locale: letras dos meses)
watch([() => JSON.stringify(content.value), () => options.background, color, locale, themeVersion], paint)

onMounted(async () => {
  if (pickedIds.value.length) await loadBooks()
  paint()
})
</script>

<style scoped>
/* Celular: uma coluna, com a prévia presa no alto. Largo: prévia à esquerda. */
.story {
  --story-width: min(15rem, 24dvh);

  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--space-4);
}

.story-intro h2 {
  margin-bottom: var(--space-2);
}

.story-intro p,
.story-note {
  margin: 0;
  color: var(--text-secondary);
  line-height: 1.5;
}

.story-preview {
  position: sticky;
  top: var(--app-bar-height, 0px);
  z-index: 1;
  display: flex;
  justify-content: center;
  /* Até a borda do cartão: cobre também a sombra dos controles que passam atrás */
  margin: 0 calc(-1 * var(--space-4));
  padding: var(--space-2) var(--space-4);
  background: var(--bg-panel);
}

.story-options {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
  min-width: 0;
}

.option h3 {
  margin: 0 0 var(--space-2);
  font-size: var(--fs-subhead);
  font-weight: 600;
}

/* As bolinhas têm folga em volta (alvo de 44 px): alinha a primeira ao texto */
.story-colors {
  margin: calc(-1 * var(--space-1)) -8px;
}

/* Dentro do cartão da seção a lista precisa de outro fundo */
.story-more :deep(.grouped-list) {
  background: var(--fill-control);
}

.story-actions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
}

.story-note {
  font-size: var(--fs-xs);
}

@media (max-width: 639.98px) {
  .story-actions > * {
    flex: 1 1 auto;
  }
}

@media (min-width: 640px) {
  .story {
    --story-width: min(20rem, 38dvh);

    grid-template-rows: auto 1fr;
    grid-template-columns: auto minmax(0, 1fr);
    column-gap: var(--space-7);
    align-items: start;
  }

  .story-preview {
    grid-row: 1 / span 2;
    top: calc(var(--app-bar-height, 0px) + var(--space-4));
    margin: 0;
    padding: 0;
  }
}
</style>
